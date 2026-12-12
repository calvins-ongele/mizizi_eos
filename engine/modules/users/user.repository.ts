// engine/modules/users/user.repository.ts
import { BaseModel } from "@/engine/lib/db/BaseModel";
import { User } from "./user.types"; 
import { db } from "@/engine/lib/db/mysql.client";
import { hashPassword, verifyPassword } from "@/engine/core/security/hash";
import { addHours } from "@/engine/utils/dates";

class UserRepository extends BaseModel<User> {
  protected table = "users";

  async findUser(user_id:string|null, company_id:string|null) {
    const [user] = await db.query(`SELECT u.id as id, u.name as name, u.email as email,dp, u.phone as phone
      , assigned_data, pos, org.uuid as uuid, role_id
      FROM ${this.table} u
      LEFT JOIN organizations org ON org.uuid = user_company_id
      WHERE u.id = ? AND org.uuid = ?
      `, [ user_id, company_id ]);

      return user ?? [];
  }

  async findByParams(email: string, company_id?:string) {
    return await this.findBy("email,user_company_id", [email, company_id]);
  }
  async findById(id:number) {
    return await this.findBy("id", [id]);
  }
  async findByEmail(email:string) {
    return await this.findBy("email", [email]);
  }

  async findRole(id:number) {
    const q = await db.query(
      `SELECT * FROM roles WHERE id = ?  `,
      [id]
    );
    return q[0] ?? null;
  }

  async emailExists(email: string, company_id?:string) {
    return await this.exists("email,user_company_id", [email, company_id]);
  }

  async requestDeletion(id:number, company_id?:any) {
    const deleted = await db.insert("requests", {
      requested_by: id,
      action: 'delete_profile',
      company_id
    });

    return deleted;
  }

  async confirmPassword(pass:string, id:number) {
    const [user] = await db.query("SELECT password from users where id = ?", [id]); 
    const ok = await verifyPassword(pass, user.password); 
    return ok;
  }

  async changePasswordSelf(form:any, id:number) {
    const hashed = await hashPassword(form.pass_2);
    
    const update  = db.update("users", {
      password: hashed
    }, "id", [id]);
  }

  async updateLastLogin(userId:number) {
    db.update("users", {
      last_login_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
    }, "id", [userId]);
  }
  
  async findAll(table:string, company_id?:string) {
    const roles = await db.query(`SELECT * FROM ${table} WHERE id > ? AND company_id = ? `, [1, company_id]);
    return roles;
  }

  
  async fetchUsers(company_id?:string, page = 1, limit = 10) {
    
    const offset = ( (page - 1)==1?1: (page - 1) ) * limit;

    const rows = await db.query(
      `SELECT 
      users.*, roles.name as role, roles.is_system as is_system 
      FROM users
      LEFT JOIN roles ON users.role_id = roles.id
      where  user_company_id = '${company_id}'
      ORDER BY id ASC 
      LIMIT ? OFFSET ? `,
      [limit, offset]
    );

    const [countRow] = await db.query(
      `SELECT COUNT(*) as total FROM users where user_company_id = '${company_id}'`
    );

    const output  = {
      data: rows,
      total: countRow.total,
      page,
      limit,
      totalPages: Math.ceil(countRow.total / limit),
    };  

    return output;
  }

  async deleteUser(id:number) {
    const user = await db.query(`SELECT * FROM users LEFT JOIN roles ON users.role_id = roles.id WHERE users.id = ?`, [id]);
    if (!user) {
      throw new Error("User not found.");
    }
    if (user[0].is_system === 1) {
      throw new Error("Cannot delete a system user.");
    }
    
    const deleted = await db.delete("users", "id = ? ", [id]);
    return deleted; 
  }

  async fetchTeams(companyId:string) { 
    const membersCount = `(SELECT COUNT(u.id)  FROM users u WHERE user_team = t.id)`;
    const teams = await db.query(`SELECT t.*, COUNT(p.id) as projectsCount, ${membersCount} AS membersCount 
      FROM teams t 
      LEFT JOIN projects p ON p.team_assigned = t.id
      WHERE t.company_id = ?`,[companyId]);

    let output:any = [];

    for(let i = 0; i < teams.length; i++) {
      const row = teams[i];
      row.initial = row.name.trim().charAt(0).toUpperCase();
      output.push(row);
    }

    return output;
  }

  async createTeams(form:any, createdBy:string|number, companyId:string) {
    const team = await db.insert(`teams`, {
      name:form.name ?? '',
      description: form.description ??'',
      created_by:createdBy,
      company_id: companyId
    });
  }

  async fetchRolesWithPermissions(companyId:string) {
     const subQuery = "(SELECT count(id) FROM users u WHERE u.role_id=r.id)";
      const roles = await db.query(`
        SELECT r.id, r.name, is_system, description, ${subQuery} as usersCount
        FROM roles r
        WHERE r.id > 1 AND r.company_id = ?
        `, [companyId]);
      
      const output:any = [];
      for (let i = 0; i < roles.length; i++) {
        const row = roles[i];
        output.push({
          id:row.id,
          name: row.name,
          isSystem:Number(row.is_system) === 1,
          users:row.usersCount,
          description:row.description,
          permissions: await db.query(`SELECT * FROM role_permissions WHERE role_id = ?`, [row.id])
        });
      }

      return output;
  }
  async updateRolesWithPermissions( form:any, companyId:string, userId:string|number) {
   console.log("Updating roles with permissions in repository:", form, companyId);
    const { roleId, perms, clearAll } = form;
    if (clearAll) {
      await db.delete("role_permissions", "role_id = ?", [roleId]);
    }
    for (const [permissionId, enabled] of Object.entries(perms)) {
      if (!Number(permissionId)) continue; // Skip non-numeric keys
      if (enabled) {
        await db.insert("role_permissions", { role_id: roleId, permission_id: permissionId, granted_by: userId });
      } else {
        await db.delete("role_permissions", "role_id = ? AND permission_id = ?", [roleId, permissionId]);
      }
    }

    return 1;
  }

  async createRoles(form:any, companyId:string) {
    const { name, description } = form;

    const roleExists = await db.query("SELECT id FROM roles WHERE name = ? AND company_id = ?", [name, companyId]);
    if (roleExists.length > 0) {
      throw new Error("Role with this name already exists.");
    } 

    const roleId = await db.insert("roles", {
      name,
      description,
      company_id: companyId,
      is_system: 0
    });
    return roleId.id;
  }

  async deleteRole(form:any, companyId:string) {
    const body = form;
    const { roleId } = body;

    const isSystemRole = await db.query("SELECT is_system FROM roles WHERE is_system = ? AND id = ?AND company_id = ?", [1,roleId, companyId]);
    if (isSystemRole.length === 0) {
      throw new Error("Role not found.");
    }

    await db.delete("roles", "id = ?", [roleId]);
    return "Role deleted successfully";
  }
  async fetchActivityLogs(companyId:string, page = 1, limit = 10) {
    const offset = ( (page - 1)==1?1: (page - 1) ) * limit;
    const logs = await db.query(
      `SELECT * FROM activity_logs
      LEFT JOIN users ON activity_logs.user_id = users.id
       WHERE company_id = ? ORDER BY activity_logs.created_at DESC LIMIT ? OFFSET ?`,
      [companyId, limit, offset]
    );
    
    const [countRow] = await db.query(
      `SELECT COUNT(*) as total FROM activity_logs where company_id = '${companyId}'`
    );

    const output  = {
      data: logs,
      total: countRow.total,
      page,
      limit,
      totalPages: Math.ceil(countRow.total / limit),
    };  

    return output;

  }
  async fetchRefundQueue(companyId:string, page = 1, limit = 10) {
    const offset = ( (page - 1)==1?1: (page - 1) ) * limit;
    /**
     * id: string;
      orderId: string;
      customerName: string;
      customerEmail: string;
      amount: number;
      currency: string;
      reason: string;
      status: RefundStatus;
      requestedAt: string;
      adminNote?: string;
     */
    const logs = await db.query(
      `SELECT rq.id as id, sale_receipt_no as orderId,c.name as customerName,c.email as customerEmail,
      rq.amount as amount, rq.currency as currency,  rr.name as reason, rq.status as status
      , rq.created_at as requestedAt, admin_note as  adminNote
      FROM refund_queue rq
      LEFT JOIN customers c ON rq.customer_id
      LEFT JOIN return_items ri ON ri.id = rq.return_id 
      LEFT JOIN return_reasons rr ON rr.id = ri.reason_id 
       WHERE rq.company_id = ? ORDER BY rq.created_at DESC LIMIT ? OFFSET ?`,
      [companyId, limit, offset]
    );
    
    
    const [countRow] = await db.query(
      `SELECT COUNT(*) as total FROM refund_queue where company_id = '${companyId}'`
    );

    const output  = {
      data: logs,
      total: countRow.total,
      page,
      limit,
      totalPages: Math.ceil(countRow.total / limit),
    };  

    return output;

  }

  async recordUserDeviceLogin(parsedAgent:UserAgentParsedData, ipAddress:string, location:string, tokenHash:string, userId:number|string, ua:string) {

    try {
      await db.insert('user_devices',{
        user_id:userId,	
        session_token_hash:tokenHash,	
        device_name:parsedAgent.deviceName,	
        browser:parsedAgent.browser,	
        os: parsedAgent.os,	
        device_type:parsedAgent.deviceType,	
        ip_address:ipAddress,	
        location:location,	
        user_agent:ua	,
        expires_in: addHours(new Date(), Number(process.env.JWT_TOKEN_EXPIRES_IN??'3') ).toISOString() 
      });
    } catch(e){}

  }












 

}

export const userRepository = new UserRepository();
