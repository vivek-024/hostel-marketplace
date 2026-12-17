import { NextRequest, NextResponse } from "next/server";
import { AiServiceError, generateListingDraft } from "@/lib/ai";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { aiDraftSchema, formatZodError } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Please sign in to use the AI listing assistant.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = aiDraftSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const draft = await generateListingDraft(parsed.data);
    return NextResponse.json({ draft });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return jsonError(err.message, err.status, { code: err.code });
    }
    return handleApiError(err);
  }
}
