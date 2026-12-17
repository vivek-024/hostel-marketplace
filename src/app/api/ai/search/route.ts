import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { runNaturalLanguageSearch } from "@/lib/ai";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { queryListings } from "@/lib/marketplace";
import { aiSearchSchema, formatZodError } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = aiSearchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const user = await getSessionUser(req);
    const db = await getDb();
    const listings = await queryListings(db, {
      status: "available",
      viewerUserId: user?.id ?? null,
    });

    const result = await runNaturalLanguageSearch(parsed.data.query, listings);
    const listingMap = new Map(listings.map((l) => [l.id, l]));

    const matchedListings = result.matches
      .map((match) => {
        const listing = listingMap.get(match.listingId);
        return listing ? { listing, reason: match.reason } : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    return NextResponse.json({
      ...result,
      results: matchedListings,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
