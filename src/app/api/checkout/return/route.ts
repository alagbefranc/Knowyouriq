import { AppError } from "@/lib/errors";
import { confirmCheckout } from "@/lib/service";

// Stripe sends the customer here after payment. Access is granted only if Stripe
// itself reports the session complete; the session id in the URL proves nothing.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id") ?? "";
  try {
    const { attemptId } = await confirmCheckout(sessionId);
    return Response.redirect(`${url.origin}/welcome/${attemptId}`, 303);
  } catch (error) {
    console.error("checkout return failed", error instanceof AppError ? error.code : error);
    return Response.redirect(`${url.origin}/?payment=failed`, 303);
  }
}
