import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { getListingById, queryListings } from "@/lib/marketplace";
import { createListingSchema, formatZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    const db = await getDb();
    const sp = req.nextUrl.searchParams;

    const maxPriceRaw = sp.get("maxPrice");
    const maxPrice =
      maxPriceRaw && maxPriceRaw.trim() !== "" ? Number(maxPriceRaw) : undefined;

    const mine = sp.get("mine") === "true";
    const favoritesOnly = sp.get("favorites") === "true";

    if ((mine || favoritesOnly) && !user) {
      return jsonError("Authentication required.", 401);
    }

    const listings = await queryListings(db, {
      q: sp.get("q") ?? undefined,
      type: sp.get("type") ?? undefined,
      category: sp.get("category") ?? undefined,
      campus: sp.get("campus") ?? undefined,
      hostelBlock: sp.get("hostelBlock") ?? undefined,
      status: sp.get("status") ?? undefined,
      maxPrice,
      sort: sp.get("sort") ?? undefined,
      mine,
      favoritesOnly,
      viewerUserId: user?.id ?? null,
    });

    return NextResponse.json({ listings });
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
      return jsonError("Please sign in to post a listing.", 401);
    }

    const body = await req.json().catch(() => null);
    const parsed = createListingSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const db = await getDb();
    const listingId = crypto.randomUUID();
    const data = parsed.data;

    await db.query(
      `INSERT INTO listings (
         id, owner_id, title, description, listing_type, category, condition,
         price_inr, deposit_inr, rental_period, campus, hostel_block, pickup_spot,
         status, image_url, tags
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'available',$14,$15)`,
      [
        listingId,
        user.id, // Server-derived owner_id; client-supplied IDs are never accepted
        data.title,
        data.description,
        data.listingType,
        data.category,
        data.condition,
        data.listingType === "free" ? 0 : data.priceInr,
        data.listingType === "rent" ? data.depositInr : 0,
        data.listingType === "rent" ? data.rentalPeriod : null,
        data.campus,
        data.hostelBlock,
        data.pickupSpot,
        data.imageUrl,
        data.tags.map((t) => t.toLowerCase()),
      ]
    );

    const listing = await getListingById(db, listingId, user.id);
    return NextResponse.json({ listing }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
