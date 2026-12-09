import { superAdminController } from "@/engine/modules/superadmin/superadmin.controller";
import { fail, ok } from "@/engine/core/http/responses";

export async function POST(req: Request) {
 
     
  try {
    const newDef = await superAdminController.createIntegrationCategory(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}


export async function GET(req: Request) {
  
  try {
    const newDef = await superAdminController.fetchIntegrationCategory(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}