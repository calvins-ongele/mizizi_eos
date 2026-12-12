import { contractDocumentsController } from "@/engine/modules/contracts/documents.controller";
import { fail, ok } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route";

// fetch contract lists
export async function GET(req: Request, { params }: { params: Promise<{ templateUuid: string }> }) {
  try {
    const { templateUuid } = await getParams(params);
    const feedback = await contractDocumentsController.getTemplate(req, templateUuid); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}