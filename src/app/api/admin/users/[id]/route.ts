import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { formatZodError } from "@/lib/validation";

const uuidSchema = z.string().uuid();
const rolePatchSchema = z.object({
  role: z.enum(["student", "admin"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid user ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (user.role !== "admin") {
      return jsonError("Administrator access required.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = rolePatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    if (id === user.id && parsed.data.role !== "admin") {
      return jsonError(
        "You cannot remove your own admin role while signed in.",
        400
      );
    }

    const db = await getDb();
    const res = await db.query(
      "UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2::uuid",
      [parsed.data.role, id]
    );
    if (res.rowCount === 0) {
      return jsonError("User not found.", 404);
    }

    return NextResponse.json({ id, role: parsed.data.role });
  } catch (err) {
    return handleApiError(err);
  }
}
