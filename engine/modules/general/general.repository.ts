import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client"; 
import { formatRelativeTime, formatSignedInDate } from "@/engine/utils/dates";


class GeneralRepositorySettings extends BaseModel<any> {
  protected table = "requested_integrations";

  async fetchIntegrations(companyId:string, scope:string) {
    //const categories = await db.query(`SELECT c.* FROM integration_categories c `);
    const ints = await db.query(`
        SELECT inr.*, c.id as cat_id, c.name as cat_name, c.description as cat_description,c.icon as cat_icon 
        from integrations_names inr
        LEFT JOIN integration_categories c ON c.id = inr.category_id 
        WHERE published = ?  `, [true]);

    const templates = [];
    const categories = [];
    const userConnections: Record<string, {
        templateId: string;
        connected: boolean;
        enabled: boolean;
        lastSynced?: string;
        credentials: Record<string, string | boolean>;
    }> = {};
    for (let i = 0; i < ints.length; i++) {
        const row = ints[i];

        const [connection] = await db.query('SELECT * FROM integration_connections where company_id = ? and integration_name_id  = ?', [companyId, row.id]);
        
        const tplId = String(row.id);
        if (connection) {
        userConnections[tplId] = {
            templateId: tplId,
            connected: connection.connection_status === 'connected',
            enabled: true,
            lastSynced: connection.last_synced ? `Last synced: ${connection.last_synced}` : 'Connected',
            credentials: JSON.parse(connection.api_keys)
        };}

        templates.push({
            id: row.id,
            name: row.name, 
            categoryId: row.cat_id,
            category: row.cat_name,
            description: row.description,
            connected: true,
            icon: row.icon,
            iconColor:row.icon_color,
            schema: JSON.parse(row.schema)
        });
        categories.push({
            id: row.cat_id,
            name: row.cat_name,
            description: row.cat_description,
            icon: row.cat_icon

        });
    }


    let where = '';
    const queryValues:string[] = [];
    if (scope !== 'admin') {
        where = "where requested_by_org_id = ? ";
        queryValues.push(companyId);
    }
    
    const reqs = await db.query(`select ri.*, institution_name, u.name as u_name
        from requested_integrations ri
        LEFT JOIN users u on requested_by_userid = u.id
        LEFT JOIN organizations org ON org.uuid = requested_by_org_id 
         ${where}`, queryValues);
    const requests:any = [];
    for(let i = 0; i < reqs.length; i++) {
        const req = reqs[i];
        requests.push({
            id: req.id,
              providerName: req.provider_name,
              useCase: req.use_case,
              requestedBy: {
                name: req.u_name,
                email: req.email,
                tenantName: req.institution_name
              },
              upvotes: 0,
              status: req.status,
              adminNote: req.admin_note,
              createdAt: req.created_at
        });
    }
  
    return {
        categories: [...new Map(categories.map(c => [c.id, c])).values() ],
        templates,
        requestedIntegrations: requests,
        userConnections
    };
  }

  async requestIntegration(form:any, userId:number|string, companyId:string) {
    
    const request = await db.insert('requested_integrations', {
        provider_name:String(form.data.providerName),
        use_case:String(form.data.useCase),
        requested_by_userid:userId,
        requested_by_org_id:companyId
    });

    return request.id;
        
  }
  async updateRequestStatus(form:any) {
    const status = await db.update('requested_integrations', {
        status:form.data.status,
        admin_note:form.data.adminNote
    }, 'id = ?', [form.id]);
    return status;
  }

  /**
   * 
   * @param form {
    "scope": "user",
    "action": "save_credentials",
    "id": 3,
    "data": {
        "credentials": {
            "api_key": "re_xxx",
            "from_email": "xccxc"
        }
    }
}
   * 
{
    "scope": "user",
    "action": "save_credentials",
    "id": 1,
    "data": {
        "credentials": {
            "paypal_client_id": "fdfd",
            "paypal_username": "fdfd",
            "paypal_password": "sdsdsd"
        }
    }
}
   */
  async saveCredentials(form:any, companyId:string, userId:string|number) {
    const [existAlready] = await db.query('select * from integration_connections where integration_name_id = ? and company_id = ? ', [form.id, companyId]);

    if (existAlready) {// update
        const updated = await db.update('integration_connections', {
            connection_status:'connected',
            api_keys: JSON.stringify(form.data.credentials)	,
            last_synced: new Date().toISOString()
        }, 'id = ? and company_id = ?', [form.id, companyId ]);    
        return updated;
    }

    const ins = await db.insert('integration_connections', {
        integration_name_id: form.id	,
        connection_status:'connected',	
        api_keys: JSON.stringify(form.data.credentials)	,
        company_id:	companyId,
        connected_by:userId,	
        last_synced: new Date().toISOString()
    });

    return ins.id;
  }
  async toggleConnection(form:any, action = 'edit') {
    /**
     * {
            "scope": "user",
            "action": "toggle_connection",
            "id": 1,
            "data": {
                "enabled": false
            }
        }
     */
    if (action === 'delete') {
        return await db.update('integration_connections', {connection_status:'deleted'},'id = ?', [form.id]); 
    }
    const toggle = (form.data.enabled === true) ? 'connected' : 'disconnected';
    return await db.update('integration_connections', {connection_status:toggle},'id = ?', [form.id]);
  }
  async fetchAuthenticatedDevices(userId:string|number, currentTokenHash:string) {
    const rows =  await db.query(`SELECT * FROM user_devices
        WHERE user_id = ? AND is_revoked = 0 
        ORDER BY (session_token_hash = ? ) DESC, last_active_at DESC
        `, [ userId, currentTokenHash]);

    const devices = (rows || []).map((row:any) => {
        const isCurrent = row.session_token_hash === currentTokenHash;
        return {
            id: String(row.id),
            deviceName: row.device_name,
            browser: row.browser,
            os: row.os,
            deviceType: row.device_type,
            ipAddress: row.ip_address,
            location: row.location,
            lastActive: isCurrent ? 'Active Now' : formatRelativeTime(row.last_active_at),
            signedInAt: formatSignedInDate(row.created_at),
            isCurrent
        };
    });

    return devices;

  }

  async revokeDevice(id:string) {
    await db.update('user_devices', {is_revoked:1}, 'id = ?',[id]);
  }
  async revokeAllOtherDevices(userId:string|number, currentTokenHash:string) {
    await db.update('user_devices', {is_revoked:1},'user_id = ? AND is_revoked = ? AND session_token_hash != ?', [ userId, 0, currentTokenHash ]);
  }
  async revokeAllDevices(userId:string|number)  {
    await db.update('user_devices', {is_revoked:1},'user_id = ? AND is_revoked = ? ', [ userId, 0 ]);
  }
  async revokeThisDevice(currentTokenHash:string) {
    await db.update('user_devices', {is_revoked:1},'session_token_hash = ? AND is_revoked = ? ', [ currentTokenHash, 0 ]);
  }





}

export const generalRepositorySettings = new GeneralRepositorySettings();
