import { userController } from "@/engine/modules/users/user.controller";
import { fail } from "@/engine/core/http/responses";

export async function GET(req: Request) {
  try {
    const newDef = await userController.fetchRolesWithPermissions(req); 
    return (newDef); 
  } catch (e) {
    return fail(e);
  }
} 
export async function POST(req: Request) {
  try {
    const newDef = await userController.createRoles(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}

export async function PUT(req: Request) {
  try {
    const newDef = await userController.updateRolesWithPermissions(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}
export async function DELETE(req: Request) {
  try {
    const newDef = await userController.deleteRole(req); 
    return (newDef); 
  } catch (e) { 
    return fail(e);
  }
}