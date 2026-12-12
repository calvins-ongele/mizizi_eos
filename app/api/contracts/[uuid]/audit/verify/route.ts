import { contractsController } from "@/engine/modules/contracts/contracts.center.controller";
import { fail, ok } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route";

//  
export async function GET(req: Request, { params }: { params: Promise<{ uuid: string }> }) {
  try {
    const { uuid } = await getParams(params);
    const feedback = await contractsController.verifyAuditChain(req, uuid); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}