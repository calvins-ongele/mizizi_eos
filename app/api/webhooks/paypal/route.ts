import { NextRequest, NextResponse } from "next/server";
import { webhookController } from "@/engine/modules/webhooks/webhook.controller";
import { fail } from "@/engine/core/http/responses"; 



export async function POST(req: NextRequest) {
  try {
    const feedback = await webhookController.verifyPaypalPayment(req);
    return feedback;

  } catch (err) {
    console.error("PayPal webhook error:", err);
    return fail( new Error( "Webhook processing failed"  ));
  }
}