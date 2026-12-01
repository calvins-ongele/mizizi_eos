import { posController } from "@/engine/modules/pos/pos.controller"; 
 
import { requireAuth } from "@/engine/core/http/auth-guard";
import { ok, fail } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route"; 

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try { 
    const { id } = await getParams(params);

    const auth = await requireAuth(req); 

    const details = await posController.getSaleDetails(id); 
    return details;
  } catch (e) {
    return fail(e);
  }
}
