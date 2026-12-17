import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { getSessionUser, resolveUserRole } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/http";
import { queryListings } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return jsonError("Authentication required.", 401);
    }
    if (user.role !== "admin") {
      return jsonError("Administrator access required.", 403);
    }

    const db = await getDb();
    const [usersRes, listings, reqStatsRes] = await Promise.all([
      db.query<{
        id: string;
        name: string;
        email: string;
        role: string;
        campus: string;
        hostel_block: string;
        created_at: string | Date;
      }>(
        `SELECT id, name, email, role, campus, hostel_block, created_at
         FROM users
         ORDER BY created_at DESC
         LIMIT 200`
      ),
      queryListings(db, {
        status: "all",
        viewerUserId: user.id,
      }),
      db.query<{
        total_requests: string;
        pending_requests: string;
        accepted_requests: string;
      }>(
        `SELECT
           COUNT(*)::text AS total_requests,
           COUNT(*) FILTER (WHERE status = 'pending')::text AS pending_requests,
           COUNT(*) FILTER (WHERE status = 'accepted')::text AS accepted_requests
         FROM requests`
      ),
    ]);

    const users = usersRes.rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: resolveUserRole(u.email, u.role),
      campus: u.campus,
      hostelBlock: u.hostel_block,
      createdAt:
        u.created_at instanceof Date
          ? u.created_at.toISOString()
          : new Date(u.created_at).toISOString(),
    }));

    const reqRow = reqStatsRes.rows[0];
    return NextResponse.json({
      stats: {
        usersCount: users.length,
        listingsCount: listings.length,
        availableListingsCount: listings.filter((l) => l.status === "available")
          .length,
        totalRequests: Number(reqRow?.total_requests ?? 0),
        pendingRequests: Number(reqRow?.pending_requests ?? 0),
        acceptedRequests: Number(reqRow?.accepted_requests ?? 0),
      },
      users,
      listings,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
