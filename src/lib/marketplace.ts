import type { DbClient } from "@/db/client";
import type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  ListingType,
  RentalPeriod,
  RequestStatus,
} from "./constants";

export interface PublicSeller {
  id: string;
  name: string;
  campus: string;
  hostelBlock: string;
}

export interface PrivateContact {
  email: string;
  roomLabel: string;
  contactHandle: string;
}

export interface ListingDTO {
  id: string;
  title: string;
  description: string;
  listingType: ListingType;
  category: ListingCategory;
  condition: ListingCondition;
  priceInr: number;
  depositInr: number;
  rentalPeriod: RentalPeriod | null;
  campus: string;
  hostelBlock: string;
  pickupSpot: string;
  status: ListingStatus;
  imageUrl: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  seller: PublicSeller;
  favoriteCount: number;
  isFavorited: boolean;
  isOwner: boolean;
  activeRequestCount?: number;
}

export interface RequestDTO {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImageUrl: string;
  listingType: ListingType;
  listingPriceInr: number;
  listingStatus: ListingStatus;
  message: string;
  offerPriceInr: number | null;
  rentalDuration: string;
  status: RequestStatus;
  sellerNote: string;
  shareContact: boolean;
  createdAt: string;
  updatedAt: string;
  buyer: {
    id: string;
    name: string;
    campus: string;
    hostelBlock: string;
  };
  seller: PublicSeller;
  sellerContact: PrivateContact | null;
  buyerContact: PrivateContact | null;
}

interface ListingRow {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  listing_type: ListingType;
  category: ListingCategory;
  condition: ListingCondition;
  price_inr: number;
  deposit_inr: number;
  rental_period: RentalPeriod | null;
  campus: string;
  hostel_block: string;
  pickup_spot: string;
  status: ListingStatus;
  image_url: string;
  tags: string[];
  created_at: string | Date;
  updated_at: string | Date;
  seller_name: string;
  seller_campus: string;
  seller_hostel_block: string;
  favorite_count: string | number;
  is_favorited: boolean;
  active_request_count: string | number;
}

function toIso(val: string | Date): string {
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

function mapListingRow(
  row: ListingRow,
  viewerUserId: string | null
): ListingDTO {
  const isOwner = Boolean(viewerUserId && viewerUserId === row.owner_id);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    listingType: row.listing_type,
    category: row.category,
    condition: row.condition,
    priceInr: Number(row.price_inr),
    depositInr: Number(row.deposit_inr),
    rentalPeriod: row.rental_period,
    campus: row.campus,
    hostelBlock: row.hostel_block,
    pickupSpot: row.pickup_spot,
    status: row.status,
    imageUrl: row.image_url,
    tags: Array.isArray(row.tags) ? row.tags : [],
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    seller: {
      id: row.owner_id,
      name: row.seller_name,
      campus: row.seller_campus,
      hostelBlock: row.seller_hostel_block,
    },
    favoriteCount: Number(row.favorite_count ?? 0),
    isFavorited: Boolean(row.is_favorited),
    isOwner,
    ...(isOwner
      ? { activeRequestCount: Number(row.active_request_count ?? 0) }
      : {}),
  };
}

export interface ListingFilterParams {
  q?: string;
  type?: string;
  category?: string;
  campus?: string;
  hostelBlock?: string;
  status?: string;
  maxPrice?: number;
  sort?: string;
  mine?: boolean;
  favoritesOnly?: boolean;
  viewerUserId?: string | null;
}

export async function queryListings(
  db: DbClient,
  filters: ListingFilterParams
): Promise<ListingDTO[]> {
  const viewerId = filters.viewerUserId ?? null;
  const values: unknown[] = [viewerId];
  const conditions: string[] = [];

  if (filters.q && filters.q.trim()) {
    values.push(`%${filters.q.trim()}%`);
    const idx = values.length;
    conditions.push(
      `(l.title ILIKE $${idx} OR l.description ILIKE $${idx} OR l.hostel_block ILIKE $${idx} OR l.campus ILIKE $${idx} OR EXISTS (SELECT 1 FROM unnest(l.tags) t WHERE t ILIKE $${idx}))`
    );
  }

  if (filters.type && filters.type !== "all") {
    values.push(filters.type);
    conditions.push(`l.listing_type = $${values.length}`);
  }

  if (filters.category && filters.category !== "all") {
    values.push(filters.category);
    conditions.push(`l.category = $${values.length}`);
  }

  if (filters.campus && filters.campus !== "all") {
    values.push(filters.campus);
    conditions.push(`l.campus = $${values.length}`);
  }

  if (filters.hostelBlock && filters.hostelBlock !== "all") {
    values.push(filters.hostelBlock);
    conditions.push(`l.hostel_block = $${values.length}`);
  }

  if (filters.status && filters.status !== "all") {
    values.push(filters.status);
    conditions.push(`l.status = $${values.length}`);
  } else if (!filters.mine && !filters.favoritesOnly) {
    // By default on public browse, hide completed listings unless explicitly filtered
    conditions.push(`l.status != 'completed'`);
  }

  if (typeof filters.maxPrice === "number" && !Number.isNaN(filters.maxPrice)) {
    values.push(filters.maxPrice);
    conditions.push(`l.price_inr <= $${values.length}`);
  }

  if (filters.mine && viewerId) {
    values.push(viewerId);
    conditions.push(`l.owner_id = $${values.length}`);
  }

  if (filters.favoritesOnly && viewerId) {
    values.push(viewerId);
    conditions.push(
      `EXISTS (SELECT 1 FROM favorites f_only WHERE f_only.listing_id = l.id AND f_only.user_id = $${values.length})`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  let orderClause = "ORDER BY l.created_at DESC";
  if (filters.sort === "price_asc") {
    orderClause = "ORDER BY l.price_inr ASC, l.created_at DESC";
  } else if (filters.sort === "price_desc") {
    orderClause = "ORDER BY l.price_inr DESC, l.created_at DESC";
  }

  const sql = `
    SELECT
      l.*,
      u.name AS seller_name,
      u.campus AS seller_campus,
      u.hostel_block AS seller_hostel_block,
      (SELECT COUNT(*) FROM favorites f WHERE f.listing_id = l.id) AS favorite_count,
      CASE WHEN $1::uuid IS NOT NULL AND EXISTS (
        SELECT 1 FROM favorites f2 WHERE f2.listing_id = l.id AND f2.user_id = $1::uuid
      ) THEN TRUE ELSE FALSE END AS is_favorited,
      (SELECT COUNT(*) FROM requests r WHERE r.listing_id = l.id AND r.status IN ('pending', 'accepted')) AS active_request_count
    FROM listings l
    JOIN users u ON u.id = l.owner_id
    ${whereClause}
    ${orderClause}
    LIMIT 100
  `;

  const result = await db.query<ListingRow>(sql, values);
  return result.rows.map((row) => mapListingRow(row, viewerId));
}

export async function getListingById(
  db: DbClient,
  listingId: string,
  viewerUserId: string | null
): Promise<ListingDTO | null> {
  const result = await db.query<ListingRow>(
    `
    SELECT
      l.*,
      u.name AS seller_name,
      u.campus AS seller_campus,
      u.hostel_block AS seller_hostel_block,
      (SELECT COUNT(*) FROM favorites f WHERE f.listing_id = l.id) AS favorite_count,
      CASE WHEN $2::uuid IS NOT NULL AND EXISTS (
        SELECT 1 FROM favorites f2 WHERE f2.listing_id = l.id AND f2.user_id = $2::uuid
      ) THEN TRUE ELSE FALSE END AS is_favorited,
      (SELECT COUNT(*) FROM requests r WHERE r.listing_id = l.id AND r.status IN ('pending', 'accepted')) AS active_request_count
    FROM listings l
    JOIN users u ON u.id = l.owner_id
    WHERE l.id = $1::uuid
    LIMIT 1
    `,
    [listingId, viewerUserId]
  );

  const row = result.rows[0];
  return row ? mapListingRow(row, viewerUserId) : null;
}

interface RequestRow {
  id: string;
  listing_id: string;
  buyer_id: string;
  message: string;
  offer_price_inr: number | null;
  rental_duration: string;
  status: RequestStatus;
  seller_note: string;
  share_contact: boolean;
  created_at: string | Date;
  updated_at: string | Date;
  listing_title: string;
  listing_image_url: string;
  listing_type: ListingType;
  listing_price_inr: number;
  listing_status: ListingStatus;
  owner_id: string;
  buyer_name: string;
  buyer_campus: string;
  buyer_hostel_block: string;
  buyer_email: string;
  buyer_room_label: string;
  buyer_contact_handle: string;
  seller_name: string;
  seller_campus: string;
  seller_hostel_block: string;
  seller_email: string;
  seller_room_label: string;
  seller_contact_handle: string;
}

export async function queryUserRequests(
  db: DbClient,
  userId: string,
  scope: "sent" | "received" | "all" = "all"
): Promise<RequestDTO[]> {
  let scopeFilter = "(r.buyer_id = $1::uuid OR l.owner_id = $1::uuid)";
  if (scope === "sent") {
    scopeFilter = "r.buyer_id = $1::uuid";
  } else if (scope === "received") {
    scopeFilter = "l.owner_id = $1::uuid";
  }

  const res = await db.query<RequestRow>(
    `
    SELECT
      r.*,
      l.title AS listing_title,
      l.image_url AS listing_image_url,
      l.listing_type AS listing_type,
      l.price_inr AS listing_price_inr,
      l.status AS listing_status,
      l.owner_id AS owner_id,
      b.name AS buyer_name,
      b.campus AS buyer_campus,
      b.hostel_block AS buyer_hostel_block,
      b.email AS buyer_email,
      b.room_label AS buyer_room_label,
      b.contact_handle AS buyer_contact_handle,
      s.name AS seller_name,
      s.campus AS seller_campus,
      s.hostel_block AS seller_hostel_block,
      s.email AS seller_email,
      s.room_label AS seller_room_label,
      s.contact_handle AS seller_contact_handle
    FROM requests r
    JOIN listings l ON l.id = r.listing_id
    JOIN users b ON b.id = r.buyer_id
    JOIN users s ON s.id = l.owner_id
    WHERE ${scopeFilter}
    ORDER BY r.created_at DESC
    `,
    [userId]
  );

  return res.rows.map((row) => {
    const isBuyer = row.buyer_id === userId;
    const isSeller = row.owner_id === userId;
    const revealSellerContact =
      (isBuyer || isSeller) &&
      row.status === "accepted" &&
      Boolean(row.share_contact);
    const revealBuyerContact = isSeller && row.status === "accepted";

    return {
      id: row.id,
      listingId: row.listing_id,
      listingTitle: row.listing_title,
      listingImageUrl: row.listing_image_url,
      listingType: row.listing_type,
      listingPriceInr: Number(row.listing_price_inr),
      listingStatus: row.listing_status,
      message: row.message,
      offerPriceInr:
        row.offer_price_inr !== null ? Number(row.offer_price_inr) : null,
      rentalDuration: row.rental_duration,
      status: row.status,
      sellerNote: row.seller_note,
      shareContact: Boolean(row.share_contact),
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
      buyer: {
        id: row.buyer_id,
        name: row.buyer_name,
        campus: row.buyer_campus,
        hostelBlock: row.buyer_hostel_block,
      },
      seller: {
        id: row.owner_id,
        name: row.seller_name,
        campus: row.seller_campus,
        hostelBlock: row.seller_hostel_block,
      },
      sellerContact: revealSellerContact
        ? {
            email: row.seller_email,
            roomLabel: row.seller_room_label,
            contactHandle: row.seller_contact_handle,
          }
        : null,
      buyerContact: revealBuyerContact
        ? {
            email: row.buyer_email,
            roomLabel: row.buyer_room_label,
            contactHandle: row.buyer_contact_handle,
          }
        : null,
    };
  });
}
