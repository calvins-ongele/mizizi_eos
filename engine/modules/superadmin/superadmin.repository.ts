// engine/modules/users/user.repository.ts
import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client";
import { Integrations_userConnections } from "@/engine/lib/other-templates/admin-integration";

class SuperAdminRepository extends BaseModel<any> {
  protected table = "permissions";
  async createPermission(data: {
    id: string | number;
    name: string;
    action: string;
    description: string;
  }) {
    if (data.action === "edit") {
      return await db.update(
        "permissions",
        {
          name: data.name,
          description: data.description,
        },
        "id = ?",
        [data.id],
      );
    }

    const [permission] = await db.query(
      "SELECT * FROM permissions WHERE name = ?",
      [data.name],
    );
    if (permission) {
      return false;
    }

    const created = await db.insert("permissions", {
      name: data.name,
      description: data.description,
    });

    return created.id ?? 0;
  }

  async fetchPermissions() {
    return await db.query("SELECT * FROM permissions ", []);
  }

  async createIntegrationCategory(form: any) {

    if (form.action === 'create_category') { 
        const [category] = await db.query("select * from integration_categories where name = ?", [form.data.name]);
        if (category) throw new Error("The category name already exists.");
       

        const insert = await db.insert("integration_categories", {
        name: form.data.name,
        description: form.data.description,
        icon: form.data.icon,
        });
        return insert.id;
    } 
    if (form.action === 'update_category') { //update categories
        const updte = await db.update("integration_categories", {
                        name: form.data.name,
                        description: form.data.description,
                        icon: form.data.icon,
                    }, 'id = ?', [form.id]);
        return updte;
    }
    if (form.action === 'delete_category') { //delete categories
        return await db.delete('integration_categories', 'id = ?', [ form.id ]);
    }

    if (form.action === 'create_template') {

        const [template] = await db.query("select * from integrations_names where name = ?", [form.data.name]);
        if (template) throw new Error("The integration template already exists.");

        const insert = await db.insert("integrations_names", {
            category_id: form.data.categoryId,
            name: form.data.name,
            description: form.data.description,
            icon: form.data.icon,
            icon_color: form.data.iconColor,
            published: form.data.published,
            schema:JSON.stringify(form.data.schema)
        });
        return insert.id;
    }
    if (form.action === 'update_template') {
        
        const insert = await db.update("integrations_names", {
            category_id: form.data.categoryId,
            name: form.data.name,
            description: form.data.description,
            icon: form.data.icon,
            icon_color: form.data.iconColor,
            published: form.data.published,
            schema:JSON.stringify(form.data.schema)
        }, 'id = ?', [form.id]);
        return insert;
    }
    if (form.action === 'delete_template') { //delete categories
        return await db.delete('integrations_names', 'id = ?', [ form.id ]);
    }


  }
  async fetchIntegrationCategory() {
    const categs = await db.query("select * from integration_categories", []);
    const templates = await db.query(`select id,category_id as categoryId, name, description, icon, icon_color as iconColor,
        published, schema
        from integrations_names`);
    const tempOutputs = [];
    for (let i = 0; i < templates.length; i++) {
        const r = templates[i];
        tempOutputs.push({
            id:          r.id,
            categoryId:  r.categoryId,
            name:        r.name,
            description: r.description,
            icon:        r.icon,
            iconColor:   r.iconColor,
            published:   r.published===1,
            schema:      JSON.parse(r.schema),
        });
    }

    return {
      categories: categs,
      templates: tempOutputs, // Integration_Templates,
      userConnections:Integrations_userConnections
    };
  }
}

export const superAdminRepository = new SuperAdminRepository();
