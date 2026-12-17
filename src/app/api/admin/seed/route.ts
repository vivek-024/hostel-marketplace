import { NextRequest, NextResponse } from "next/server";
import { seedDatabase } from "@/db/seed";
import { getSessionUser, isSameOriginRequest } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";

export async function POST(req: NextRequest) {
  try {
    if (!isSameOriginRequest(req)) {
      return jsonError("Cross-origin request blocked.", 403);
    }

    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (user.role !== "admin") {
      return jsonError("Administrator access required.", 403);
    }

    const result = await seedDatabase();
    return NextResponse.json({
      message: `Catalog sync complete: added ${result.listingsCreated} sample hostel items.`,
      ...result,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
