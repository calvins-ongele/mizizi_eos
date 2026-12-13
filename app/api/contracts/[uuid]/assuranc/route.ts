import { NextRequest } from "next/server";
import { ok, fail } from "@/engine/core/http/responses";
import { contractSigningController } from "@/engine/modules/contracts/signing.controllers";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ uuid: string }> }
) {
  try {
    const { uuid } = await context.params;
    return await contractSigningController.patchAssurance(req, uuid);    
  } catch (err: any) {
    return fail(err || "Failed to update assurance settings");
  }
}