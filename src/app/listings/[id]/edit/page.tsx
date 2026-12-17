import Link from "next/link";
import { z } from "zod";
import { getDb } from "@/db/client";
import { getSessionUser } from "@/lib/auth";
import { getListingById } from "@/lib/marketplace";
import { ListingForm } from "@/components/ListingForm";

export const dynamic = "force-dynamic";

export default async function EditListingPage({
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
          <Link href="/" className="btn btn-secondary">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  if (user && !listing.isOwner) {
    return (
      <div className="container" style={{ paddingBlock: "3rem", maxWidth: "600px" }}>
        <div className="panel">
          <h1>Permission denied</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Only the student who posted this listing can edit it.
          </p>
          <Link href={`/listings/${listing.id}`} className="btn btn-secondary">
            Back to Listing
          </Link>
        </div>
      </div>
    );
  }

  return <ListingForm mode="edit" initialListing={listing} />;
}
