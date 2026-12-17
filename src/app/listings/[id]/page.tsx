import Link from "next/link";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser } from "@/lib/auth";
import { getListingById, queryUserRequests } from "@/lib/marketplace";
import { ListingDetailClient } from "@/components/ListingDetailClient";

export const dynamic = "force-dynamic";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return (
      <div className="container" style={{ paddingBlock: "3rem" }}>
        <div className="panel">
          <h1>Listing not found</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            This listing link is invalid or may have been removed.
          </p>
          <Link href="/" className="btn btn-secondary">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  const user = await getSessionUser();
  const db = await getDb();
  const listing = await getListingById(db, id, user?.id ?? null);

  if (!listing) {
    return (
      <div className="container" style={{ paddingBlock: "3rem" }}>
        <div className="panel">
          <h1>Listing not found</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            This listing may have been deleted by the seller.
          </p>
          <Link href="/" className="btn btn-secondary">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  let viewerRequest = null;
  if (user && !listing.isOwner) {
    const sent = await queryUserRequests(db, user.id, "sent");
    viewerRequest = sent.find((r) => r.listingId === id) ?? null;
  }

  return (
    <ListingDetailClient
      initialListing={listing}
      initialViewerRequest={viewerRequest}
    />
  );
}
