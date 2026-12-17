import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { queryUserRequests } from "@/lib/marketplace";
import { createRequestSchema, formatZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }

    const scopeParam = req.nextUrl.searchParams.get("scope");
    const scope =
      scopeParam === "sent" || scopeParam === "received" ? scopeParam : "all";

    const db = await getDb();
    const requests = await queryUserRequests(db, user.id, scope);
    return NextResponse.json({ requests });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }
    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Please sign in to send a buyer request.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const listingRes = await db.query<{
      id: string;
      owner_id: string;
      status: string;
    }>(
      "SELECT id, owner_id, status FROM listings WHERE id = $1::uuid LIMIT 1",
      [parsed.data.listingId]
    );

    const listing = listingRes.rows[0];
    if (!listing) {
      return jsonError("Listing not found.", 404);
    }

    if (listing.owner_id === user.id) {
      return jsonError("You cannot send a request for your own listing.", 400);
    }

    if (listing.status !== "available") {
      return jsonError(
        "This listing is currently reserved or completed and not accepting new requests.",
        409
      );
    }

    const dupRes = await db.query<{ id: string }>(
      `SELECT id FROM requests
       WHERE buyer_id = $1::uuid AND listing_id = $2::uuid AND status IN ('pending', 'accepted')
       LIMIT 1`,
      [user.id, parsed.data.listingId]
    );

    if (dupRes.rows.length > 0) {
      return jsonError(
        "You already have an active request for this listing.",
        409
      );
    }

    const requestId = crypto.randomUUID();
    await db.query(
      `INSERT INTO requests (id, buyer_id, listing_id, message, offer_price_inr, rental_duration, status)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, 'pending')`,
      [
        requestId,
        user.id,
        parsed.data.listingId,
        parsed.data.message,
        parsed.data.offerPriceInr,
        parsed.data.rentalDuration,
      ]
    );

    const allSent = await queryUserRequests(db, user.id, "sent");
    const created = allSent.find((r) => r.id === requestId) ?? null;

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
