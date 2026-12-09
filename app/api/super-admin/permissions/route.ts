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
export async function POST(req: Request) {
  try {
    const newDef = await superAdminController.createPermissions(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}
export async function DELETE(req: Request) {
  try {
    const newDef = await superAdminController.deletePermissions(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}