import { getDb } from "@/db/client";
import { getSessionUser } from "@/lib/auth";
import { queryListings, type ListingDTO } from "@/lib/marketplace";
import { MarketplaceHome } from "@/components/MarketplaceHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let listings: ListingDTO[] = [];
  let initialError: string | null = null;

  try {
    const user = await getSessionUser();
    const db = await getDb();
    listings = await queryListings(db, {
      status: "available",
      viewerUserId: user?.id ?? null,
    });
  } catch (err) {
    initialError =
      err instanceof Error
        ? err.message
        : "Database connection is not configured yet.";
  }

  return (
    <MarketplaceHome initialListings={listings} initialError={initialError} />
  );
}
