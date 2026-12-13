import { NextRequest } from "next/server";
import { ok, fail } from "@/engine/core/http/responses";
import { contractSigningRepository } from "@/engine/modules/contracts/signing.repository";
import { VerifyKycSessionSchema } from "@/engine/core/validation/schemas/contract/signing.schema";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();
    const parsed = VerifyKycSessionSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues.map((e) => e.message).join("; "));
    }

    const forwarded = req.headers.get("x-forwarded-for");
    const res = await contractSigningRepository.verifySessionKyc(token, parsed.data, {
      ipAddress: forwarded ? forwarded.split(",")[0].trim() : undefined,
      userAgent: req.headers.get("user-agent") || undefined,
      originUrl: req.nextUrl.origin,
    });
    return ok(res);
  } catch (err: any) {
    return fail(err || "KYC verification failed");
  }
}