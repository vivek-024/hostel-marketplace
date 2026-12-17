import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { queryListings } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    const db = await getDb();
    const listings = await queryListings(db, {
      favoritesOnly: true,
      status: "all",
      viewerUserId: user.id,
    });
    return NextResponse.json({ listings });
  } catch (err) {
    return handleApiError(err);
  }
}
