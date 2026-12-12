import { NextRequest } from "next/server";
import { contractSigningController } from "@/engine/modules/contracts/signing.controllers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await context.params;
  return await contractSigningController.dispatch(req, uuid);
}