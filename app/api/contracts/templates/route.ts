import { contractDocumentsController } from "@/engine/modules/contracts/documents.controller";
import { fail, ok } from "@/engine/core/http/responses";

//  
export async function GET(req: Request) {
  try {
    const feedback = await contractDocumentsController.listTemplates(req); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}

// 
export async function POST(req: Request) {
  try {
    const feedback = await contractDocumentsController.createTemplate(req); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
