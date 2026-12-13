import crypto from "crypto";
import { NextRequest } from "next/server";
import { ok, fail } from "@/engine/core/http/responses";
import { contractRemindersService } from "@/engine/modules/contracts/services/reminders.service";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CONTRACT_CRON_SECRET;
  if (!secret) return false;

  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.headers.get("x-cron-secret") || "").trim();

  if (!token || token.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

export async function POST(req: NextRequest) {
  try {
    if (!isAuthorized(req)) {
      return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const originUrl = (process.env.APP_URL || req.nextUrl.origin).replace(/\/+$/, "");

    const summary = await contractRemindersService.runScheduledSweep({
      originUrl,
      organizationUuid: body?.organizationUuid || undefined,
      signingCooldownHours:
        typeof body?.signingCooldownHours === "number" ? body.signingCooldownHours : 48,
    });

    return ok(summary);
  } catch (err: any) {
    return fail(err.message || "Scheduled reminder sweep failed");
  }
}

export async function GET(req: NextRequest) {
  return POST(req);
}