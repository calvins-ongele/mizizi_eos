import { contractSigningController } from "@/engine/modules/contracts/signing.controllers";
import { fail, ok } from "@/engine/core/http/responses";
import { getParams } from "@/engine/core/http/route";
import { NextRequest } from "next/server";

// fetch contract lists
export async function GET(req: NextRequest, { params }: { params: Promise<{ uuid: string }> }) {
  try {
    const { uuid } = await getParams(params);
    return await contractSigningController.listFields(req, uuid); 
  } catch (e) {
    return fail(e);
  }
}

export async function POST( req: NextRequest, context: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await context.params;
  return contractSigningController.saveFields(req, uuid);
}