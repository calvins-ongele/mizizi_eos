import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client"; 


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
    for (let i = 0; i < ints.length; i++) {
        const row = ints[i];
        templates.push({
            id: row.id,
            name: row.name,
            categoryId: row.cat_id,
            category: row.cat_name,
            description: row.description,
            connected: false,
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
        requestedIntegrations: requests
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





}

export const generalRepositorySettings = new GeneralRepositorySettings();
