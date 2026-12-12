import { contractDocumentsController } from "@/engine/modules/contracts/documents.controller";
import { fail, ok } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route";

//  
export async function POST(req: Request, { params }: { params: Promise<{ uuid: string }> }) {
  try {
    const { uuid } = await getParams(params);
    const feedback = await contractDocumentsController.generateFromTemplate(req, uuid); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}