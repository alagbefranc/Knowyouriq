import { errorResponse } from "@/lib/errors";
import { checkout } from "@/lib/service";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const result = await checkout({
      attemptId: String(body?.attemptId ?? ""),
      consent: body?.consent,
      origin: new URL(request.url).origin,
    });
    if (result.mode === "mock") return Response.json({ renewsOn: result.renewsOn.toISOString() }, { status: 201 });
    return Response.json({ clientSecret: result.clientSecret, publishableKey: result.publishableKey });
  } catch (error) {
    return errorResponse(error);
  }
}
