import { contractsController } from "@/engine/modules/contracts/contracts.center.controller";
import { fail, ok } from "@/engine/core/http/responses";

// fetch contract lists
export async function GET(req: Request) {
  try {
    const feedback = await contractsController.list(req); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}

//create contracts
export async function POST(req: Request) {
  try {
    const feedback = await contractsController.create(req); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
