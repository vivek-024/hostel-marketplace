import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  clearSessionCookie,
  isSameOriginRequest,
  revokeSessionToken,
} from "@/lib/auth";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { handleApiError, jsonError } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      const db = await getDb();
      await revokeSessionToken(db, token);
    }
    const res = NextResponse.json({ message: "Signed out successfully." });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
