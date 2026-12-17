import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { formatZodError, updateProfileSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    await db.query(
      `UPDATE users
       SET name = $1, campus = $2, hostel_block = $3, room_label = $4, contact_handle = $5, updated_at = NOW()
       WHERE id = $6::uuid`,
      [
        parsed.data.name,
        parsed.data.campus,
        parsed.data.hostelBlock,
        parsed.data.roomLabel,
        parsed.data.contactHandle,
        user.id,
      ]
    );

    return NextResponse.json({
      user: {
        ...user,
        name: parsed.data.name,
        campus: parsed.data.campus,
        hostelBlock: parsed.data.hostelBlock,
        roomLabel: parsed.data.roomLabel,
        contactHandle: parsed.data.contactHandle,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
