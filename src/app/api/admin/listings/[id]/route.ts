import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { LISTING_STATUSES } from "@/lib/constants";
import { handleApiError, jsonError } from "@/lib/http";
import { getListingById } from "@/lib/marketplace";
import { formatZodError } from "@/lib/validation";

const uuidSchema = z.string().uuid();
const adminListingPatchSchema = z.object({
  status: z.enum(LISTING_STATUSES),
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
      return jsonError("Invalid listing ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (user.role !== "admin") {
      return jsonError("Administrator access required.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = adminListingPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const res = await db.query(
      "UPDATE listings SET status = $1, updated_at = NOW() WHERE id = $2::uuid",
      [parsed.data.status, id]
    );
    if (res.rowCount === 0) {
      return jsonError("Listing not found.", 404);
    }

    const updated = await getListingById(db, id, user.id);
    return NextResponse.json({ listing: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid listing ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (user.role !== "admin") {
      return jsonError("Administrator access required.", 403);
    }

    const db = await getDb();
    const res = await db.query("DELETE FROM listings WHERE id = $1::uuid", [id]);
    if (res.rowCount === 0) {
      return jsonError("Listing not found.", 404);
    }

    return NextResponse.json({ message: "Listing removed by admin." });
  } catch (err) {
    return handleApiError(err);
  }
}
