import { Client, Environment, OrdersController, CheckoutPaymentIntent, SubscriptionsController, ApplicationContextUserAction } from "@paypal/paypal-server-sdk";

export interface CaptureResult {
  orderId: string;
  status: string;
  captureId?: string;
  amountValue?: string;
  currencyCode?: string;
  raw: unknown;
}

export class PayPal {
        
    private config = {
        clientCredentialsAuthCredentials: {
            oAuthClientId: process.env.PAYPAL_CLIENT_ID!,
            oAuthClientSecret: process.env.PAYPAL_CLIENT_SECRET!,
        },
        environment: (process.env.PAYPAL_ENV === "production") ? Environment.Production : Environment.Sandbox,  
    };
    private PAYPAL_API_BASE = (process.env.PAYPAL_ENV === "production") ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

    constructor(clientId:string, clientSecret:string) { 
        this.config.clientCredentialsAuthCredentials.oAuthClientId = clientId;
        this.config.clientCredentialsAuthCredentials.oAuthClientSecret = clientSecret;
    }

        init() { 
            const client = new Client(this.config); 
            const ordersController = new OrdersController(client);
            return ordersController;
        }

    async createOrder(amount:number) {
        const { body } = await this.init().createOrder({
            body: {
            intent: CheckoutPaymentIntent.Capture,
            purchaseUnits: [
                {
                amount: {
                    currencyCode: "USD",
                    value: `${amount}`,
                },
                },
            ],
            },
        });

        console.log(body);

        return body;
    }


async createSubscription(planId: string, returnUrl: string, cancelUrl: string) {
    const client = new Client(this.config); 
    const subscriptionsController = new SubscriptionsController( client );
    const { body } = await subscriptionsController.createSubscription({
        body: {
        planId,
        applicationContext: {
            returnUrl,
            cancelUrl,
            userAction: ApplicationContextUserAction.SubscribeNow,
        },
        },
    });

  // body.id is the subscription ID; body.links contains the approval URL if redirecting
  return body;
}
async getSubscription(subscriptionId: string) {
    const client = new Client(this.config); 
    const subscriptionsController = new SubscriptionsController( client );
    const { body } = await subscriptionsController.getSubscription({
        id: subscriptionId,
    });

    return body;
}
async getPayPalAccessToken(): Promise<string> {
  const credentials = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(`${this.PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Failed to obtain PayPal access token: ${res.status}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}


async verifyPayPalWebhook(headers: Headers, webhookEvent: unknown): Promise<boolean> {
  const transmissionId = headers.get("paypal-transmission-id");
  const transmissionTime = headers.get("paypal-transmission-time");
  const certUrl = headers.get("paypal-cert-url");
  const authAlgo = headers.get("paypal-auth-algo");
  const transmissionSig = headers.get("paypal-transmission-sig");

  if (
    !transmissionId ||
    !transmissionTime ||
    !certUrl ||
    !authAlgo ||
    !transmissionSig
  ) {
    return false;
  }

  const accessToken = await this.getPayPalAccessToken();

  const res = await fetch(
    `${this.PAYPAL_API_BASE}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transmission_id: transmissionId,
        transmission_time: transmissionTime,
        cert_url: certUrl,
        auth_algo: authAlgo,
        transmission_sig: transmissionSig,
        webhook_id: process.env.PAYPAL_WEBHOOK_ID,
        webhook_event: webhookEvent,
      }),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    return false;
  }

  const result = (await res.json()) as { verification_status?: string };
  return result.verification_status === "SUCCESS";
}
async capturePayment(orderId: string): Promise<CaptureResult> {
  if (!orderId || typeof orderId !== "string") {
    throw new Error("A valid PayPal orderId is required to capture payment.");
  }

  const { body, statusCode } = await this.init().captureOrder({
    id: orderId,
    prefer: "return=representation",
  });

  if (statusCode < 200 || statusCode >= 300) {
    throw new Error(`PayPal capture failed with status ${statusCode}`);
  }

  // Extract the first completed capture details if present
  const firstPurchaseUnit = body.purchaseUnits?.[0];
  const firstCapture = firstPurchaseUnit?.payments?.captures?.[0];

  return {
    orderId: body.id ?? orderId,
    status: body.status ?? "UNKNOWN",
    captureId: firstCapture?.id,
    amountValue: firstCapture?.amount?.value,
    currencyCode: firstCapture?.amount?.currencyCode,
    raw: body,
  };
}











} 