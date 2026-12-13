import { NextRequest } from "next/server";
import { ok, fail } from "@/engine/core/http/responses";
import { contractVerificationService } from "@/engine/modules/contracts/services/verification.service";

export async function GET(req: NextRequest) {
  try {
    const hash = req.nextUrl.searchParams.get("hash") || "";
    if (!hash.trim()) {
      return fail("Missing 'hash' query parameter");
    }

    const result = await contractVerificationService.verifyBySha256(hash);
    return ok(result);
  } catch (err: any) {
    return fail(err.message || "Failed to verify document hash");
  }
}