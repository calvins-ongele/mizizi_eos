import { NextRequest, NextResponse } from "next/server"; 
import { fail } from "@/engine/core/http/responses";
import { webhookController } from "@/engine/modules/webhooks/webhook.controller";

export const runtime = "nodejs";

export async function POST( req: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;

    return await webhookController.capturePaypalPayment(req, orderId);
   
    
  } catch (err) {
    console.error("Error capturing PayPal order:", err);
    return fail( new Error( "Failed to capture payment" ));
  }
}