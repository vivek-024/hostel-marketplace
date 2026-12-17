import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { getListingById, queryUserRequests } from "@/lib/marketplace";
import { formatZodError, updateListingSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const uuidSchema = z.string().uuid();

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid listing ID.", 400);
    }

    const user = await getSessionUser(req);
    const db = await getDb();
    const listing = await getListingById(db, id, user?.id ?? null);
    if (!listing) {
      return jsonError("Listing not found.", 404);
    }

    let viewerRequest = null;
    if (user && !listing.isOwner) {
      const sent = await queryUserRequests(db, user.id, "sent");
      viewerRequest = sent.find((r) => r.listingId === id) ?? null;
    }

    return NextResponse.json({ listing, viewerRequest });
  } catch (err) {
    return handleApiError(err);
  }
}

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

    const db = await getDb();
    const existing = await getListingById(db, id, user.id);
    if (!existing) {
      return jsonError("Listing not found.", 404);
    }
    if (!existing.isOwner) {
      return jsonError("You do not have permission to edit this listing.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = updateListingSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const data = parsed.data;
    const nextType = data.listingType ?? existing.listingType;
    const nextPrice =
      nextType === "free" ? 0 : (data.priceInr ?? existing.priceInr);
    const nextDeposit =
      nextType === "rent" ? (data.depositInr ?? existing.depositInr) : 0;
    const nextPeriod =
      nextType === "rent"
        ? (data.rentalPeriod ?? existing.rentalPeriod ?? "month")
        : null;

    if (nextType !== "free" && nextPrice <= 0) {
      return jsonError(
        "Sale and rental listings require a price greater than ₹0.",
        400
      );
    }

    await db.query(
      `UPDATE listings
       SET title = $1,
           description = $2,
           listing_type = $3,
           category = $4,
           condition = $5,
           price_inr = $6,
           deposit_inr = $7,
           rental_period = $8,
           campus = $9,
           hostel_block = $10,
           pickup_spot = $11,
           status = $12,
           image_url = $13,
           tags = $14,
           updated_at = NOW()
       WHERE id = $15::uuid AND owner_id = $16::uuid`,
      [
        data.title ?? existing.title,
        data.description ?? existing.description,
        nextType,
        data.category ?? existing.category,
        data.condition ?? existing.condition,
        nextPrice,
        nextDeposit,
        nextPeriod,
        data.campus ?? existing.campus,
        data.hostelBlock ?? existing.hostelBlock,
        data.pickupSpot ?? existing.pickupSpot,
        data.status ?? existing.status,
        data.imageUrl ?? existing.imageUrl,
        (data.tags ?? existing.tags).map((t) => t.toLowerCase()),
        id,
        user.id,
      ]
    );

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

    const db = await getDb();
    const existing = await getListingById(db, id, user.id);
    if (!existing) {
      return jsonError("Listing not found.", 404);
    }
    if (!existing.isOwner) {
      return jsonError("You do not have permission to delete this listing.", 403);
    }

    await db.query(
      "DELETE FROM listings WHERE id = $1::uuid AND owner_id = $2::uuid",
      [id, user.id]
    );

    return NextResponse.json({ message: "Listing deleted." });
  } catch (err) {
    return handleApiError(err);
  }
}
