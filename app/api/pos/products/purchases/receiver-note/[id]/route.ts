import { productsController } from "@/engine/modules/products/products.controller"; 
 
import { requireAuth } from "@/engine/core/http/auth-guard";
import { ok, fail } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route";
import { parseId } from "@/engine/core/http/params";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try { 
    const { id } = await getParams(params);

    const auth = await requireAuth(req);
    const purchaseId = parseId(id);

    const note = await productsController.getPurchasesReceipt(purchaseId); 
    return note;
  } catch (e) {
    return fail(e);
  }
}
