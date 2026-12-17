import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import {
  attachSessionCookie,
  createSession,
  hashPassword,
  isSameOriginRequest,
  resolveUserRole,
} from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { formatZodError, registerSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const existing = await db.query<{ id: string }>(
      "SELECT id FROM users WHERE email = $1 LIMIT 1",
      [parsed.data.email]
    );
    if (existing.rows.length > 0) {
      return jsonError("An account with this email already exists.", 409);
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);
    const role = resolveUserRole(parsed.data.email, "student");

    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, campus, hostel_block, room_label, contact_handle)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        userId,
        parsed.data.name,
        parsed.data.email,
        passwordHash,
        role,
        parsed.data.campus,
        parsed.data.hostelBlock,
        parsed.data.roomLabel,
        parsed.data.contactHandle,
      ]
    );

    const { token, expiresAt } = await createSession(db, userId);

    const res = NextResponse.json(
      {
        user: {
          id: userId,
          name: parsed.data.name,
          email: parsed.data.email,
          role,
          campus: parsed.data.campus,
          hostelBlock: parsed.data.hostelBlock,
          roomLabel: parsed.data.roomLabel,
          contactHandle: parsed.data.contactHandle,
        },
      },
      { status: 201 }
    );
    attachSessionCookie(res, token, expiresAt);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
