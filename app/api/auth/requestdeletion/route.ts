import { userController } from "@/engine/modules/users/user.controller";
import { fail } from "@/engine/core/http/responses";
import { requireAdmin, requireAuth } from "@/engine/core/http/auth-guard";

export async function DELETE(req: Request) {
  try {
    const auth = await requireAuth(req);
    requireAdmin(auth.role??'');
    return await userController.requestDeletion(req);
  } catch (e) {
    return fail(e);
  }
}
