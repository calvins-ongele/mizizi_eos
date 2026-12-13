import { NextRequest } from "next/server";
import {  fail } from "@/engine/core/http/responses";  
import { lifeCycleContractController } from "@/engine/modules/contracts/lifecycle.controller"


export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ uuid: string }> }
) {
  try {
    const { uuid } = await context.params;
    return await lifeCycleContractController.patchUpdateContractTerms(req, uuid);
    
  } catch (err: any) {
    console.log("LIFECYCLEPATCH::", err);
    return fail(err || "Failed to update contract terms");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ uuid: string }> }
) {
  try {
    
    const { uuid } = await context.params;
    return await lifeCycleContractController.transitionLifecycle(req, uuid);
  } catch (err: any) {
    console.log("LIFECYCLEPOST::", err);
    return fail(err || "Failed to transition contract lifecycle");
  }
}