import { contractDocumentsController } from "@/engine/modules/contracts/documents.controller";
import { fail, ok } from "@/engine/core/http/responses"; 

//  
export async function GET(req: Request, { params }: { params: Promise<{  docUuid:string }> }) {
    
  try {
    const {  docUuid } = await params;  
    const feedback = await contractDocumentsController.streamActivePdf(req, docUuid); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}