import { NextRequest } from "next/server";
import { contractSigningController } from "@/engine/modules/contracts/signing.controllers";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  return await contractSigningController.streamPortalPdf(req, token);
}