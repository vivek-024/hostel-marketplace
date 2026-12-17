import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  attachSessionCookie,
  createSession,
  isSameOriginRequest,
  verifyPassword,
} from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { formatZodError, loginSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const resUser = await db.query<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      campus: string;
      hostel_block: string;
      room_label: string;
      contact_handle: string;
    }>(
      `SELECT id, name, email, password_hash, campus, hostel_block, room_label, contact_handle
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [parsed.data.email]
    );

    const user = resUser.rows[0];
    if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
      return jsonError("Invalid email or password.", 401);
    }

    const { token, expiresAt } = await createSession(db, user.id);

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        campus: user.campus,
        hostelBlock: user.hostel_block,
        roomLabel: user.room_label,
        contactHandle: user.contact_handle,
      },
    });
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
