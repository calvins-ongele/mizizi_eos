import { valid } from "@/engine/core/http/validator";
import { ok, created, fail } from "@/engine/core/http/responses"; 
import { requireAuth, requireAdmin } from "@/engine/core/http/auth-guard";
import { webhookRepository } from "./webhook.repository";  
import { PayPal } from "@/engine/lib/paypal";

interface PayPalWebhookEvent {
  id: string;
  event_type: string;
  create_time: string;
  resource_type: string;
  resource: Record<string, unknown>;
}

export const webhookController = { 
   
    async verifyPaypalPayment(req:Request) {
        const rawBody = await req.text();
        if (!rawBody) {
        return fail(new Error('Empty request body'));
        }
        
        const event = JSON.parse(rawBody) as PayPalWebhookEvent;
        const pp = new PayPal('','');
        const isValid = await pp.verifyPayPalWebhook(req.headers, event);
        if (!isValid) {
        return fail ( new Error( "Invalid PayPal webhook signature"  ));
    

    // 1. Check idempotency in your DB using `event.id` before mutating records
    // const alreadyProcessed = await db.webhookEvent.findUnique({ where: { id: event.id } });
    // if (alreadyProcessed) return NextResponse.json({ received: true }, { status: 200 });

    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED": {
        // One-time order capture succeeded
        // const captureId = event.resource.id as string;
        break;
      }

      case "BILLING.SUBSCRIPTION.ACTIVATED":
      case "PAYMENT.SALE.COMPLETED": {
        // Subscription activated or recurring renewal payment succeeded
        // const subscriptionId = (event.resource.billing_agreement_id ?? event.resource.id) as string;
        break;
      }

      case "BILLING.SUBSCRIPTION.CANCELLED":
      case "BILLING.SUBSCRIPTION.EXPIRED":
      case "BILLING.SUBSCRIPTION.SUSPENDED": {
        // Subscription ended or paused — revoke/downgrade user access
        // const subscriptionId = event.resource.id as string;
        break;
      }

      default:
        break;
    }

    // 2. Record `event.id` as processed
    return ok({ received: true } );
    }
    },

    async capturePaypalPayment(req:Request, orderId:string) {
        // Optional: verify the order in your database first and check if already captured
        // to keep repeated capture calls idempotent.
        const pp = new PayPal('', '');
        const result = await pp.capturePayment(orderId);

        if (result.status !== "COMPLETED") {
        return fail(
            { error: `Order capture status is ${result.status}`, data: result } 
        );
        }

        // Persist captureId, status, and mark your internal order/cart as paid here
        return ok(
        {
            orderId: result.orderId,
            captureId: result.captureId,
            status: result.status,
            amount: result.amountValue
            ? { value: result.amountValue, currency: result.currencyCode }
            : undefined,
        } 
        );

    },

    async createPaypalOrder(req:Request) {
        const auth = await webhookRepository.getAuthenticatedContext(req);   
        const form = await req.json();
        if (!Number.isNaN(Number(form.amount))) return fail("Please enter a valid amount");

        const [orgKeys] = await webhookRepository.fetchKeys(auth.user_company_id, 'PayPal'); 
        if (orgKeys && (orgKeys.api_keys.length > 0)) {  
          //{paypal_client_id":"fdfd","paypal_username":"fdfd","paypal_password":"sdsdsd"}
          const ppKeys:{paypal_client_id?:string, paypal_username?:string, paypal_password?:string} = JSON.parse(orgKeys.api_keys) as {paypal_client_id?:string, paypal_username?:string, paypal_password?:string};  
          const pp = new PayPal(ppKeys.paypal_client_id??'', ppKeys.paypal_password??'');
          const result = await pp.createOrder( Number(form.amount) );
          return ok(result);
        }

    } 


};
