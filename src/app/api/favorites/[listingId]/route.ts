import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

const uuidSchema = z.string().uuid();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ listingId: string }> }
) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const { listingId } = await context.params;
    if (!uuidSchema.safeParse(listingId).success) {
      return jsonError("Invalid listing ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Please sign in to save favorites.", 401);
    }

    const db = await getDb();
    const listingRes = await db.query<{ id: string }>(
      "SELECT id FROM listings WHERE id = $1::uuid LIMIT 1",
      [listingId]
    );
    if (listingRes.rows.length === 0) {
      return jsonError("Listing not found.", 404);
    }

    await db.query(
      `INSERT INTO favorites (user_id, listing_id)
       VALUES ($1::uuid, $2::uuid)
       ON CONFLICT (user_id, listing_id) DO NOTHING`,
      [user.id, listingId]
    );

    const countRes = await db.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM favorites WHERE listing_id = $1::uuid",
      [listingId]
    );

    return NextResponse.json({
      favorited: true,
      favoriteCount: Number(countRes.rows[0]?.count ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ listingId: string }> }
) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const { listingId } = await context.params;
    if (!uuidSchema.safeParse(listingId).success) {
      return jsonError("Invalid listing ID.", 400);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }

    const db = await getDb();
    await db.query(
      "DELETE FROM favorites WHERE user_id = $1::uuid AND listing_id = $2::uuid",
      [user.id, listingId]
    );

    const countRes = await db.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM favorites WHERE listing_id = $1::uuid",
      [listingId]
    );

    return NextResponse.json({
      favorited: false,
      favoriteCount: Number(countRes.rows[0]?.count ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
