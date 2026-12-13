import { defaultGateway, type GatewayEvent } from "@/lib/payments";
import { handlePaymentEvent } from "@/lib/service";

// Stripe calls this for payments, renewals, cancellations, refunds and disputes.
// The raw body is needed to check the signature, so it is read as text.
export async function POST(request: Request) {
  const gateway = defaultGateway();
  if (!gateway) return new Response("Payments are not configured", { status: 503 });
  let event: GatewayEvent;
  try {
    event = await gateway.readEvent(await request.text(), request.headers.get("stripe-signature") ?? "");
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    const { handled } = await handlePaymentEvent(event);
    return Response.json({ received: true, handled });
  } catch (error) {
    // A 500 makes Stripe retry the event later.
    console.error("stripe event failed", event.type, error);
    return new Response("Handler error", { status: 500 });
  }
}
