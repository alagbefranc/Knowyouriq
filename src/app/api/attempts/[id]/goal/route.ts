import { errorResponse } from "@/lib/errors";
import { setGoal } from "@/lib/service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    return Response.json(await setGoal({ attemptId: id, goal: body?.goal }));
  } catch (error) {
    return errorResponse(error);
  }
}
