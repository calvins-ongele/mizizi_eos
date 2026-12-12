import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client"; 


class WebhookRepository extends BaseModel<any> {
  protected table = "";

  async fetchPaypalKeys() {
    const keys = await db.query('');
  }

   



}

export const webhookRepository = new WebhookRepository();
