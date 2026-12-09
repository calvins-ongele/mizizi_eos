import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client"; 


class WebhookRepository extends BaseModel<any> {
  protected table = "";

   



}

export const webhookRepository = new WebhookRepository();
