// engine/core/db/BaseModel.ts
import { AuthError } from "@/engine/core/http/errors";
import { db } from "@/engine/lib/db/mysql.client";
import { sha256Hex } from "@/engine/utils/crypto";
import { isExpired } from "@/engine/utils/dates";
import { headers } from "next/headers";
import { renderEmailTemplate } from "../mails/render.template";
import { EmailOptions } from "../mails/email.types";
import { sendMailNodemailer, sendMailResend, sendMailSendGrid } from "../mails/send";
import { requireAuth } from "@/engine/core/http/auth-guard";

export abstract class BaseModel<T> {
  protected abstract table: string;

  async find(id: number, pk = "id") {
    const r = await db.query<T[]>(
      `SELECT * FROM ${this.table} WHERE ${pk} = ? LIMIT 1`,
      [id]
    );
    return r[0] ?? null;
  }

  all() {
    return db.query<T[]>(`SELECT * FROM ${this.table}`);
  }

  where(col: string, op: string, value: any) {
    return db.query<T[]>(`SELECT * FROM ${this.table} WHERE ${col} ${op} ?`, [
      value,
    ]);
  }

  async firstWhere(col: string, value: []) {
    const where = col.split(",");
    for (let i = 0; i < where.length; i++) {
      where[i] = `${where[i]} = ? AND `;
    }
    // Remove the trailing " AND "
    where[where.length - 1] = where[where.length - 1].slice(0, -5);
    const r = await db.query<T[]>(
      `SELECT * FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value
    ); 
    console.log(`SELECT * FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value)
    return r[0] ?? null;
  }

  // alias — reads nicer in domain logic
  async findBy(col: string, value: any) {
    return await this.firstWhere(col, value);
  }

  async exists(col: string, value:any ) {
    const where = col.split(",");
    for (let i = 0; i < where.length; i++) {
      where[i] = `${where[i]} = ? AND `;
    }

    // Remove the trailing " AND "
    where[where.length - 1] = where[where.length - 1].slice(0, -5);
    const r = await db.query<any[]>(
      `SELECT 1 FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value
    );
    return Boolean(r.length);
  }

  async count() {
    const r = await db.query<{ count: number }[]>(
      `SELECT COUNT(*) AS count FROM ${this.table}`
    );
    return r[0].count;
  }

  create(values: Record<string, any>) {
    return db.insert(this.table, values);
  }

  update(values: Record<string, any>, where: string, params: any[], overrideTable = '') {
    let table = this.table;
    if (overrideTable.length > 0) table = overrideTable;
    return db.update(table, values, where, params);
  }

  delete(where: string, params: any[], overrideTable = '') {
    let table = this.table;
    if (overrideTable.length > 0) table = overrideTable;
    return db.delete(table, where, params);
  }
  async logAction(user_id: number|string,action: string, details: string,company_id?: string) {
    const headersList = await headers();
    const forwardedFor = headersList.get("x-forwarded-for");
    const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : headersList.get("x-real-ip") || 'Unknown';
    const agent = headersList.get("user-agent") ?? 'Unknown';

    db.insert("activity_logs", {
      user_id,
      action,
      details,
      user_ip:ip,
      user_agent:agent,
      company_id 
    });
  }

  async saveCustomer(company_id:string, name:string, phone:string, email:string, address = '' ) {
    const [exists] = await db.query('select * from customers where company_id = ? and (email = ? OR phone = ?)', [company_id, email, phone]);
    if (exists) return exists.id;

    const user = await db.insert('customers', {
      name,email, phone, address,company_id
    });

    return user.id;
  }
  
  async getAuthenticatedContext(req:Request ) {
    const auth = await requireAuth(req); 
    const currentTokenHash = sha256Hex(auth.token??'');
    const [rows] =  await db.query(`SELECT user_id, expires_in FROM user_devices
        WHERE session_token_hash = ? AND is_revoked = 0 limit 1`, [currentTokenHash]);
 

    if (!rows || rows.length === 0 ) {
      throw new AuthError();
    }

    const expires = isExpired(rows.expires_in||'');
    if ( (expires === true) || (rows.expires_in.length === 0)) {
       await db.update('user_devices', {is_revoked:1},'user_id = ? AND is_revoked = ? AND session_token_hash = ? ', [ auth.id??"", 0, currentTokenHash ]);
    }

    // update current session's last active
    await db.update('user_devices', {
      last_active_at: new Date().toISOString(),
    }, 'user_id = ? AND session_token_hash = ? AND is_revoked = ? ',[
      auth.id??'', currentTokenHash, 0
    ]);
  
    return {
        userEmail: auth.email ?? '',
        userId: Number(rows.user_id), //user_id
        userRole: auth.role ?? '',
        user_company_id:auth.user_company_id??'', //org uuid
        organizationUuid: auth.user_company_id??'',
        currentTokenHash
    };
  }

  async fetchKeys(companyId:string, providerName?:string) {
    let providerText = '';
    const queryValues = [companyId];
    if ((providerName?.length??0) > 0) {
      providerText = 'AND icat.name = ?';
      queryValues.push(providerName??"");
    }
    return await db.query(`
      SELECT iname.name providerName,api_keys
      FROM integration_connections icon
      JOIN integrations_names iname ON iname.id = icon.integration_name_id
      JOIN integration_categories icat ON icat.id = iname.category_id
      WHERE connection_status = 'connected' AND published = 1
      AND icon.company_id = ? ${providerText} `, queryValues );
      
  }


  /**
   * 
   * @param data 
   *  attachemt sample [ {
                filename:`invoice.pdf`, 
                content: pdfBuffer,
                contentType: 'application/pdf'
              } ]
   */
  async SendMail(data:{orgUuid:string, to:string, subject:string, mailBody:string, attachment?:[ {
                filename: string; //`invoice.pdf`, 
                content: Buffer;
                contentType:string; //'application/pdf'
              } ] | undefined}) {
    
    if (process.env.NODE_ENV !== "production") {
      //fail silently
      return 0;
    }
    const org = await db.organizationData({uuid:data.orgUuid});  
    let companyId = data.orgUuid;

    if (process.env.SELF_HOSTED !== 'Y') companyId = process.env.DEFAULT_UID ?? '';

     const emailConfigs = await this.fetchKeys(companyId, 'Mailing');

      let configDetails:{api_key?:string, from_email?:string};
      const options: EmailOptions = { 
            to: data.to,
            from: '',
            subject: data.subject,
            html: renderEmailTemplate(data.mailBody, { title: data.subject }),
            attachments: data.attachment
          };
          
      const defaultProvider = {
        providerName: 'NodeMailer',
        api_keys: JSON.stringify({api_key:"samplekey",from_email:process.env.DEFAULT_EMAIL_FROM})
      };

      //default to nodemailer
      emailConfigs.push(defaultProvider);

      for (let i = 0; i < emailConfigs.length; i++ ) {
        const config = emailConfigs[i];
        if (config.api_keys.length === 0) continue;
        configDetails = JSON.parse(config.api_keys) as {api_key?:string, from_email?:string};
        
        if ((configDetails.api_key?.length === 0) || (configDetails.from_email?.length === 0) ) continue;

        //send & break
        options.from = `${org.institution_name} <${configDetails.from_email}>`;
        let response;
        let result;

        switch (config.providerName) {
          case 'Resend':
            response = await sendMailResend(options, configDetails.api_key);
            result = await response.json();
            if (!response.ok) throw new Error(result?.data?.message ?? "Error sending email");
            break;
          case 'SendGrid': 
            response = await sendMailSendGrid(options, configDetails.api_key);
            result = await response.json();
            if (!response.ok) throw new Error(result?.data?.message ?? "Error sending email");
            break;
          default:
            // 'NodeMailer': 
            response = await sendMailNodemailer(options);
            result = await response.json();
            if (!response.ok) throw new Error(result?.data?.message ?? "Error sending email");
            
            break; 
        }

        return 1;
                
        
      }

  }



}
