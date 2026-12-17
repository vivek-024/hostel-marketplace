import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { resetDbStateForTests } from "@/db/client";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { GET as meRoute } from "@/app/api/auth/me/route";
import { GET as listListingsRoute, POST as createListingRoute } from "@/app/api/listings/route";
import {
  DELETE as deleteListingRoute,
  GET as getListingRoute,
  PATCH as updateListingRoute,
} from "@/app/api/listings/[id]/route";
import {
  DELETE as removeFavRoute,
  POST as addFavRoute,
} from "@/app/api/favorites/[listingId]/route";
import { GET as listRequestsRoute, POST as createRequestRoute } from "@/app/api/requests/route";
import { PATCH as updateRequestRoute } from "@/app/api/requests/[id]/route";
import { POST as aiDraftRoute } from "@/app/api/ai/draft-listing/route";
import { POST as aiSearchRoute } from "@/app/api/ai/search/route";
import { GET as adminOverviewRoute } from "@/app/api/admin/overview/route";
import { DELETE as adminDeleteListingRoute } from "@/app/api/admin/listings/[id]/route";
import { POST as adminSeedRoute } from "@/app/api/admin/seed/route";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

function makeJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  cookie?: string
): NextRequest {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    host: "localhost:3000",
  };
  if (cookie) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${cookie}`;
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") || "";
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match) {
    throw new Error("Missing session cookie in response");
  }
  return match[1];
}

describe("HostelMarket API integration", () => {
  beforeEach(() => {
    resetDbStateForTests();
    delete process.env.GEMINI_API_KEY;
  });

  it("supports registration, auth, ownership checks, privacy-by-default requests, favorites, and AI fallbacks", async () => {
    // 1. Register Seller
    const regSellerRes = await registerRoute(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Seller One",
        email: "seller1@campus.edu",
        password: "Password123!",
        campus: "North Campus",
        hostelBlock: "Hostel A (Cedar)",
        roomLabel: "A-101",
        contactHandle: "@seller1_private",
      })
    );
    expect(regSellerRes.status).toBe(201);
    const sellerCookie = extractSessionCookie(regSellerRes);
    const sellerData = (await regSellerRes.json()) as { user: { id: string } };

    // Duplicate email rejected
    const dupRegRes = await registerRoute(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Duplicate",
        email: "seller1@campus.edu",
        password: "Password123!",
        campus: "North Campus",
        hostelBlock: "Hostel A (Cedar)",
      })
    );
    expect(dupRegRes.status).toBe(409);

    // 2. Register Buyer
    const regBuyerRes = await registerRoute(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Buyer Two",
        email: "buyer2@campus.edu",
        password: "Password123!",
        campus: "Engineering Quad",
        hostelBlock: "Hostel B (Banyan)",
      })
    );
    expect(regBuyerRes.status).toBe(201);
    const buyerCookie = extractSessionCookie(regBuyerRes);

    // Login works and /me works
    const loginRes = await loginRoute(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email: "buyer2@campus.edu",
        password: "Password123!",
      })
    );
    expect(loginRes.status).toBe(200);
    const meRes = await meRoute(
      makeJsonRequest("http://localhost:3000/api/auth/me", "GET", undefined, buyerCookie)
    );
    const meData = (await meRes.json()) as { user: { email: string } };
    expect(meData.user.email).toBe("buyer2@campus.edu");

    // 3. Unauthenticated user cannot create listing
    const unauthCreate = await createListingRoute(
      makeJsonRequest("http://localhost:3000/api/listings", "POST", {
        title: "Unauthorized Item",
        description: "Should fail because no session cookie is attached",
        listingType: "sell",
        category: "other",
        condition: "good",
        priceInr: 250,
        campus: "North Campus",
        hostelBlock: "Hostel A (Cedar)",
        imageUrl: "/images/samples/desk-lamp.svg",
      })
    );
    expect(unauthCreate.status).toBe(401);

    // 4. Seller creates listing (even if spoofed owner_id is sent, server derives seller.id)
    const createRes = await createListingRoute(
      makeJsonRequest(
        "http://localhost:3000/api/listings",
        "POST",
        {
          title: "Warm Study Desk Lamp",
          description: "Works via USB-C and wall plug, great for late study nights.",
          listingType: "sell",
          category: "furniture",
          condition: "like_new",
          priceInr: 450,
          campus: "North Campus",
          hostelBlock: "Hostel A (Cedar)",
          pickupSpot: "Cedar Mess Porch",
          imageUrl: "/images/samples/desk-lamp.svg",
          tags: ["lamp", "study"],
          owner_id: "00000000-0000-0000-0000-000000000000",
        },
        sellerCookie
      )
    );
    expect(createRes.status).toBe(201);
    const createdPayload = (await createRes.json()) as {
      listing: {
        id: string;
        seller: Record<string, unknown>;
      };
    };
    const listingId = createdPayload.listing.id;
    expect(createdPayload.listing.seller.id).toBe(sellerData.user.id);
    // Seller private details must NOT exist in public listing DTO
    expect(createdPayload.listing.seller.email).toBeUndefined();
    expect(createdPayload.listing.seller.contactHandle).toBeUndefined();
    expect(createdPayload.listing.seller.roomLabel).toBeUndefined();

    // 5. Public browse works without an account and hides private seller info
    const publicListRes = await listListingsRoute(
      makeJsonRequest("http://localhost:3000/api/listings?q=Lamp", "GET")
    );
    expect(publicListRes.status).toBe(200);
    const publicList = (await publicListRes.json()) as {
      listings: Array<{ id: string; seller: Record<string, unknown> }>;
    };
    expect(publicList.listings).toHaveLength(1);
    expect(publicList.listings[0].seller.email).toBeUndefined();

    // 6. Buyer cannot edit or delete Seller's listing (403)
    const forbiddenEdit = await updateListingRoute(
      makeJsonRequest(
        `http://localhost:3000/api/listings/${listingId}`,
        "PATCH",
        { priceInr: 10 },
        buyerCookie
      ),
      { params: Promise.resolve({ id: listingId }) }
    );
    expect(forbiddenEdit.status).toBe(403);

    const forbiddenDelete = await deleteListingRoute(
      makeJsonRequest(
        `http://localhost:3000/api/listings/${listingId}`,
        "DELETE",
        undefined,
        buyerCookie
      ),
      { params: Promise.resolve({ id: listingId }) }
    );
    expect(forbiddenDelete.status).toBe(403);

    // 7. Buyer favorites toggle
    const favAdd = await addFavRoute(
      makeJsonRequest(
        `http://localhost:3000/api/favorites/${listingId}`,
        "POST",
        undefined,
        buyerCookie
      ),
      { params: Promise.resolve({ listingId }) }
    );
    expect(favAdd.status).toBe(200);
    expect((await favAdd.json()).favoriteCount).toBe(1);

    const favDel = await removeFavRoute(
      makeJsonRequest(
        `http://localhost:3000/api/favorites/${listingId}`,
        "DELETE",
        undefined,
        buyerCookie
      ),
      { params: Promise.resolve({ listingId }) }
    );
    expect(favDel.status).toBe(200);
    expect((await favDel.json()).favoriteCount).toBe(0);

    // 8. Prevent self-request
    const selfReq = await createRequestRoute(
      makeJsonRequest(
        "http://localhost:3000/api/requests",
        "POST",
        {
          listingId,
          message: "Trying to buy my own item",
        },
        sellerCookie
      )
    );
    expect(selfReq.status).toBe(400);

    // 9. Buyer submits valid request, contact stays hidden while pending
    const buyReq = await createRequestRoute(
      makeJsonRequest(
        "http://localhost:3000/api/requests",
        "POST",
        {
          listingId,
          message: "Can I pick this up tonight around 7 PM?",
          offerPriceInr: 420,
        },
        buyerCookie
      )
    );
    expect(buyReq.status).toBe(201);
    const buyReqData = (await buyReq.json()) as {
      request: { id: string; status: string; sellerContact: unknown };
    };
    expect(buyReqData.request.status).toBe("pending");
    expect(buyReqData.request.sellerContact).toBeNull();

    // Prevent duplicate request
    const dupReq = await createRequestRoute(
      makeJsonRequest(
        "http://localhost:3000/api/requests",
        "POST",
        {
          listingId,
          message: "Duplicate request attempt",
        },
        buyerCookie
      )
    );
    expect(dupReq.status).toBe(409);

    // 10. Buyer cannot accept their own request (403)
    const buyerAcceptAttempt = await updateRequestRoute(
      makeJsonRequest(
        `http://localhost:3000/api/requests/${buyReqData.request.id}`,
        "PATCH",
        { action: "accept" },
        buyerCookie
      ),
      { params: Promise.resolve({ id: buyReqData.request.id }) }
    );
    expect(buyerAcceptAttempt.status).toBe(403);

    // 11. Seller accepts request & shares contact -> listing becomes reserved & buyer sees contact
    const acceptRes = await updateRequestRoute(
      makeJsonRequest(
        `http://localhost:3000/api/requests/${buyReqData.request.id}`,
        "PATCH",
        {
          action: "accept",
          sellerNote: "Meet at Cedar porch at 7 PM",
          shareContact: true,
          reserveListing: true,
        },
        sellerCookie
      ),
      { params: Promise.resolve({ id: buyReqData.request.id }) }
    );
    expect(acceptRes.status).toBe(200);

    const buyerSentRes = await listRequestsRoute(
      makeJsonRequest(
        "http://localhost:3000/api/requests?scope=sent",
        "GET",
        undefined,
        buyerCookie
      )
    );
    const buyerSent = (await buyerSentRes.json()) as {
      requests: Array<{
        status: string;
        sellerContact: { email: string; roomLabel: string; contactHandle: string } | null;
      }>;
    };
    expect(buyerSent.requests[0].status).toBe("accepted");
    expect(buyerSent.requests[0].sellerContact).toEqual({
      email: "seller1@campus.edu",
      roomLabel: "A-101",
      contactHandle: "@seller1_private",
    });

    const detailAfterAccept = await getListingRoute(
      makeJsonRequest(
        `http://localhost:3000/api/listings/${listingId}`,
        "GET",
        undefined,
        buyerCookie
      ),
      { params: Promise.resolve({ id: listingId }) }
    );
    const detailData = (await detailAfterAccept.json()) as {
      listing: { status: string };
    };
    expect(detailData.listing.status).toBe("reserved");

    // 12. AI endpoints handle missing GEMINI_API_KEY gracefully
    const aiDraftRes = await aiDraftRoute(
      makeJsonRequest(
        "http://localhost:3000/api/ai/draft-listing",
        "POST",
        { notes: "Selling scientific calculator casio 500" },
        sellerCookie
      )
    );
    expect(aiDraftRes.status).toBe(503);
    const aiDraftErr = (await aiDraftRes.json()) as { code: string };
    expect(aiDraftErr.code).toBe("AI_MISSING_KEY");

    const aiSearchRes = await aiSearchRoute(
      makeJsonRequest("http://localhost:3000/api/ai/search", "POST", {
        query: "lamp under 500",
      })
    );
    expect(aiSearchRes.status).toBe(200);
    const aiSearchData = (await aiSearchRes.json()) as {
      aiUsed: boolean;
      aiStatus: string;
    };
    expect(aiSearchData.aiUsed).toBe(false);
    expect(aiSearchData.aiStatus).toBe("missing_key");

    // 13. Admin authorization & moderation via ADMIN_EMAILS
    process.env.ADMIN_EMAILS = "admin.test@campus.edu";
    const nonAdminOverview = await adminOverviewRoute(
      makeJsonRequest("http://localhost:3000/api/admin/overview", "GET", undefined, buyerCookie)
    );
    expect(nonAdminOverview.status).toBe(403);

    const regAdminRes = await registerRoute(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Campus Admin",
        email: "admin.test@campus.edu",
        password: "Password123!",
        campus: "North Campus",
        hostelBlock: "Hostel A (Cedar)",
      })
    );
    expect(regAdminRes.status).toBe(201);
    const adminCookie = extractSessionCookie(regAdminRes);
    const adminPayload = (await regAdminRes.json()) as { user: { role: string } };
    expect(adminPayload.user.role).toBe("admin");

    const adminOverviewRes = await adminOverviewRoute(
      makeJsonRequest("http://localhost:3000/api/admin/overview", "GET", undefined, adminCookie)
    );
    expect(adminOverviewRes.status).toBe(200);
    const overviewData = (await adminOverviewRes.json()) as {
      stats: { usersCount: number; listingsCount: number };
    };
    expect(overviewData.stats.usersCount).toBe(3);
    expect(overviewData.stats.listingsCount).toBe(1);

    const adminDelRes = await adminDeleteListingRoute(
      makeJsonRequest(
        `http://localhost:3000/api/admin/listings/${listingId}`,
        "DELETE",
        undefined,
        adminCookie
      ),
      { params: Promise.resolve({ id: listingId }) }
    );
    expect(adminDelRes.status).toBe(200);

    // 14. Admin sample catalog seeding (403 for student, 200 for admin, idempotent)
    const studentSeedRes = await adminSeedRoute(
      makeJsonRequest("http://localhost:3000/api/admin/seed", "POST", undefined, buyerCookie)
    );
    expect(studentSeedRes.status).toBe(403);

    const adminSeedRes = await adminSeedRoute(
      makeJsonRequest("http://localhost:3000/api/admin/seed", "POST", undefined, adminCookie)
    );
    expect(adminSeedRes.status).toBe(200);
    const seedData = (await adminSeedRes.json()) as { listingsCreated: number };
    expect(seedData.listingsCreated).toBe(16);

    delete process.env.ADMIN_EMAILS;
  });
});
