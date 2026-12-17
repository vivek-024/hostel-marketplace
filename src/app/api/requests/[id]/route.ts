import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { queryUserRequests } from "@/lib/marketplace";
import { formatZodError, updateRequestSchema } from "@/lib/validation";

const uuidSchema = z.string().uuid();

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
      return jsonError("Invalid request ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = updateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const rowRes = await db.query<{
      id: string;
      buyer_id: string;
      listing_id: string;
      status: string;
      owner_id: string;
      listing_status: string;
    }>(
      `SELECT r.id, r.buyer_id, r.listing_id, r.status, l.owner_id, l.status AS listing_status
       FROM requests r
       JOIN listings l ON l.id = r.listing_id
       WHERE r.id = $1::uuid
       LIMIT 1`,
      [id]
    );

    const existing = rowRes.rows[0];
    if (!existing) {
      return jsonError("Request not found.", 404);
    }

    const { action, sellerNote, shareContact, reserveListing } = parsed.data;

    if (action === "withdraw") {
      if (existing.buyer_id !== user.id) {
        return jsonError("Only the buyer can withdraw this request.", 403);
      }
      if (existing.status !== "pending" && existing.status !== "accepted") {
        return jsonError("This request can no longer be withdrawn.", 409);
      }

      await db.query(
        `UPDATE requests SET status = 'withdrawn', updated_at = NOW() WHERE id = $1::uuid`,
        [id]
      );

      if (existing.status === "accepted" && existing.listing_status === "reserved") {
        const otherAccepted = await db.query<{ id: string }>(
          `SELECT id FROM requests WHERE listing_id = $1::uuid AND status = 'accepted' LIMIT 1`,
          [existing.listing_id]
        );
        if (otherAccepted.rows.length === 0) {
          await db.query(
            `UPDATE listings SET status = 'available', updated_at = NOW() WHERE id = $1::uuid`,
            [existing.listing_id]
          );
        }
      }

      const updated = (await queryUserRequests(db, user.id, "sent")).find(
        (r) => r.id === id
      );
      return NextResponse.json({ request: updated });
    }

    // accept or decline -> seller only
    if (existing.owner_id !== user.id) {
      return jsonError(
        "Only the listing owner can accept or decline buyer requests.",
        403
      );
    }

    if (existing.status !== "pending") {
      return jsonError("Only pending requests can be updated.", 409);
    }

    const nextStatus = action === "accept" ? "accepted" : "declined";
    await db.query(
      `UPDATE requests
       SET status = $1,
           seller_note = $2,
           share_contact = $3,
           updated_at = NOW()
       WHERE id = $4::uuid`,
      [
        nextStatus,
        sellerNote,
        action === "accept" ? shareContact : false,
        id,
      ]
    );

    if (action === "accept" && reserveListing) {
      await db.query(
        `UPDATE listings SET status = 'reserved', updated_at = NOW() WHERE id = $1::uuid AND status = 'available'`,
        [existing.listing_id]
      );
    }

    const updated = (await queryUserRequests(db, user.id, "received")).find(
      (r) => r.id === id
    );
    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
