"use client";

import Link from "next/link";
import { Heart, MapPin, Sparkles } from "lucide-react";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LISTING_TYPE_LABELS,
  RENTAL_PERIOD_LABELS,
  STATUS_LABELS,
} from "@/lib/constants";
import type { ListingDTO } from "@/lib/marketplace";

interface ListingCardProps {
  listing: ListingDTO;
  onToggleFavorite?: (listingId: string, currentlyFavorited: boolean) => void;
  favoriteBusy?: boolean;
  aiReason?: string;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function ListingCard({
  listing,
  onToggleFavorite,
  favoriteBusy = false,
  aiReason,
}: ListingCardProps) {
  const typePillClass =
    listing.listingType === "sell"
      ? "pill pill-sell"
      : listing.listingType === "rent"
        ? "pill pill-rent"
        : "pill pill-free";

  const statusPillClass =
    listing.status === "available"
      ? "pill pill-available"
      : listing.status === "reserved"
        ? "pill pill-reserved"
        : "pill pill-completed";

  return (
    <article className="listing-card">
      <img
        src={listing.imageUrl}
        alt={`${listing.title} (${CATEGORY_LABELS[listing.category]})`}
        loading="lazy"
      />

      <header className="listing-card-header">
        <div className="listing-card-badges">
          <span className={typePillClass}>
            {LISTING_TYPE_LABELS[listing.listingType]}
          </span>
          <span className={statusPillClass}>
            {STATUS_LABELS[listing.status]}
          </span>
          <span
            style={{
              fontSize: "0.76rem",
              color: "var(--ink-soft)",
              fontWeight: 600,
            }}
          >
            {CONDITION_LABELS[listing.condition]}
          </span>
        </div>

        <h3 className="listing-card-title">
          <Link href={`/listings/${listing.id}`} className="card-link">
            {listing.title}
          </Link>
        </h3>
      </header>

      <div className="listing-card-body">
        <p className="listing-card-desc">{listing.description}</p>

        {aiReason ? (
          <p
            style={{
              margin: 0,
              fontSize: "0.8rem",
              padding: "0.4rem 0.6rem",
              borderRadius: "8px",
              background: "var(--ai-bg)",
              color: "var(--ai-ink)",
              display: "flex",
              alignItems: "flex-start",
              gap: "0.35rem",
            }}
          >
            <Sparkles size={14} style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
            <span>{aiReason}</span>
          </p>
        ) : null}

        <div className="listing-card-meta">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
            <MapPin size={14} aria-hidden="true" />
            {listing.hostelBlock} · {listing.campus}
          </span>
        </div>
      </div>

      <footer className="listing-card-footer">
        <div>
          <div className="price-tag">
            {listing.listingType === "free" ? (
              "Free"
            ) : (
              <>
                {formatInr(listing.priceInr)}
                {listing.listingType === "rent" && listing.rentalPeriod ? (
                  <span className="price-sub">
                    {" "}
                    {RENTAL_PERIOD_LABELS[listing.rentalPeriod]}
                  </span>
                ) : null}
              </>
            )}
          </div>
          {listing.listingType === "rent" && listing.depositInr > 0 ? (
            <div className="price-sub">
              Deposit: {formatInr(listing.depositInr)}
            </div>
          ) : null}
        </div>

        {onToggleFavorite ? (
          <button
            type="button"
            className="fav-btn"
            aria-pressed={listing.isFavorited}
            aria-label={
              listing.isFavorited
                ? `Remove ${listing.title} from saved favorites`
                : `Save ${listing.title} to favorites`
            }
            disabled={favoriteBusy}
            onClick={() => onToggleFavorite(listing.id, listing.isFavorited)}
          >
            <Heart
              size={15}
              fill={listing.isFavorited ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>{listing.favoriteCount}</span>
          </button>
        ) : null}
      </footer>
    </article>
  );
}
