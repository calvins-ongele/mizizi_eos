import { superAdminController } from "@/engine/modules/superadmin/superadmin.controller";
import { fail } from "@/engine/core/http/responses";

export async function GET(req: Request) {
  try {
    const newDef = await superAdminController.fetchPermissions(req); 
    return (newDef); 
  } catch (e) {
    return fail(e);
  }
}
