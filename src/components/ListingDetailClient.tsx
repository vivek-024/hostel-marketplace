"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Heart,
  Lock,
  MapPin,
  Send,
  Tag,
  Trash2,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LISTING_STATUSES,
  LISTING_TYPE_LABELS,
  RENTAL_PERIOD_LABELS,
  STATUS_LABELS,
  type ListingStatus,
} from "@/lib/constants";
import type { ListingDTO, RequestDTO } from "@/lib/marketplace";
import { useAuth } from "./AuthContext";
import { formatInr } from "./ListingCard";

interface ListingDetailClientProps {
  initialListing: ListingDTO;
  initialViewerRequest: RequestDTO | null;
}

export function ListingDetailClient({
  initialListing,
  initialViewerRequest,
}: ListingDetailClientProps) {
  const { user } = useAuth();
  const router = useRouter();

  const [listing, setListing] = useState<ListingDTO>(initialListing);
  const [viewerRequest, setViewerRequest] = useState<RequestDTO | null>(
    initialViewerRequest
  );

  // Favorite
  const [favBusy, setFavBusy] = useState(false);

  // Request form
  const [message, setMessage] = useState("");
  const [offerPrice, setOfferPrice] = useState("");
  const [rentalDuration, setRentalDuration] = useState("");
  const [reqBusy, setReqBusy] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);

  // Owner management
  const [statusBusy, setStatusBusy] = useState(false);
  const [ownerMessage, setOwnerMessage] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const isOwner = Boolean(user && user.id === listing.seller.id);

  async function handleToggleFavorite() {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`);
      return;
    }
    setFavBusy(true);
    try {
      const res = await fetch(`/api/favorites/${listing.id}`, {
        method: listing.isFavorited ? "DELETE" : "POST",
      });
      const data = (await res.json()) as {
        favorited?: boolean;
        favoriteCount?: number;
      };
      if (res.ok) {
        setListing((prev) => ({
          ...prev,
          isFavorited: Boolean(data.favorited),
          favoriteCount: data.favoriteCount ?? prev.favoriteCount,
        }));
      }
    } finally {
      setFavBusy(false);
    }
  }

  async function handleSendRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqError(null);
    setReqSuccess(null);
    setReqBusy(true);

    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          message,
          offerPriceInr: offerPrice.trim() ? Number(offerPrice) : null,
          rentalDuration,
        }),
      });
      const data = (await res.json()) as { request?: RequestDTO; error?: string };
      if (!res.ok || !data.request) {
        throw new Error(data.error || "Could not submit request.");
      }
      setViewerRequest(data.request);
      setReqSuccess("Your request was sent! The seller will review it privately.");
      setMessage("");
    } catch (err) {
      setReqError(
        err instanceof Error ? err.message : "Failed to send request."
      );
    } finally {
      setReqBusy(false);
    }
  }

  async function handleWithdrawRequest() {
    if (!viewerRequest) return;
    setReqBusy(true);
    setReqError(null);
    try {
      const res = await fetch(`/api/requests/${viewerRequest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "withdraw" }),
      });
      const data = (await res.json()) as { request?: RequestDTO; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not withdraw request.");
      }
      setViewerRequest(data.request ?? null);
      setReqSuccess("Request withdrawn.");
    } catch (err) {
      setReqError(err instanceof Error ? err.message : "Withdrawal failed.");
    } finally {
      setReqBusy(false);
    }
  }

  async function handleStatusChange(nextStatus: ListingStatus) {
    setStatusBusy(true);
    setOwnerMessage(null);
    try {
      const res = await fetch(`/api/listings/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { listing?: ListingDTO; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || "Failed to update status.");
      }
      setListing(data.listing);
      setOwnerMessage(`Listing marked as ${STATUS_LABELS[nextStatus]}.`);
    } catch (err) {
      setOwnerMessage(
        err instanceof Error ? err.message : "Failed to update listing."
      );
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleDelete() {
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        deleteDialogRef.current?.close();
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setDeleteBusy(false);
    }
  }

  const hasActiveRequest =
    viewerRequest &&
    (viewerRequest.status === "pending" || viewerRequest.status === "accepted");

  return (
    <div className="container" style={{ paddingBlockStart: "1.5rem" }}>
      <Link
        href="/"
        className="btn btn-ghost btn-sm"
        style={{ marginInlineStart: "-0.5rem" }}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to campus listings
      </Link>

      <div className="detail-layout">
        <div>
          <img
            src={listing.imageUrl}
            alt={listing.title}
            className="detail-image"
          />

          <div className="panel" style={{ marginBlockStart: "1.25rem" }}>
            <h2 style={{ fontSize: "1.2rem", marginBlockEnd: "0.6rem" }}>
              About this item
            </h2>
            <p style={{ marginBlock: "0 1rem", whiteSpace: "pre-line" }}>
              {listing.description}
            </p>

            {listing.tags.length > 0 ? (
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                {listing.tags.map((t) => (
                  <span
                    key={t}
                    className="pill"
                    style={{
                      background: "var(--bg-subtle)",
                      color: "var(--ink-muted)",
                    }}
                  >
                    <Tag size={12} aria-hidden="true" />
                    {t}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div className="panel">
            <div className="listing-card-badges" style={{ marginBlockEnd: "0.75rem" }}>
              <span
                className={`pill ${
                  listing.listingType === "sell"
                    ? "pill-sell"
                    : listing.listingType === "rent"
                      ? "pill-rent"
                      : "pill-free"
                }`}
              >
                {LISTING_TYPE_LABELS[listing.listingType]}
              </span>
              <span
                className={`pill ${
                  listing.status === "available"
                    ? "pill-available"
                    : listing.status === "reserved"
                      ? "pill-reserved"
                      : "pill-completed"
                }`}
              >
                {STATUS_LABELS[listing.status]}
              </span>
              <span className="pill" style={{ background: "var(--bg-subtle)" }}>
                {CATEGORY_LABELS[listing.category]}
              </span>
            </div>

            <h1 style={{ fontSize: "1.75rem", marginBlockEnd: "0.6rem" }}>
              {listing.title}
            </h1>

            <div style={{ marginBlockEnd: "1rem" }}>
              <div className="price-tag" style={{ fontSize: "1.65rem" }}>
                {listing.listingType === "free" ? (
                  "Free (Give Away)"
                ) : (
                  <>
                    {formatInr(listing.priceInr)}
                    {listing.listingType === "rent" && listing.rentalPeriod ? (
                      <span className="price-sub" style={{ fontSize: "0.95rem" }}>
                        {" "}
                        {RENTAL_PERIOD_LABELS[listing.rentalPeriod]}
                      </span>
                    ) : null}
                  </>
                )}
              </div>
              {listing.listingType === "rent" && listing.depositInr > 0 ? (
                <div style={{ fontSize: "0.9rem", color: "var(--ink-muted)" }}>
                  Refundable security deposit: {formatInr(listing.depositInr)}
                </div>
              ) : null}
            </div>

            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.45rem 1rem",
                margin: "0 0 1.15rem",
                fontSize: "0.92rem",
              }}
            >
              <dt style={{ fontWeight: 600, color: "var(--ink-muted)" }}>Condition</dt>
              <dd style={{ margin: 0 }}>{CONDITION_LABELS[listing.condition]}</dd>
              <dt style={{ fontWeight: 600, color: "var(--ink-muted)" }}>Location</dt>
              <dd style={{ margin: 0 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                  <MapPin size={15} aria-hidden="true" />
                  {listing.hostelBlock}, {listing.campus}
                </span>
              </dd>
              {listing.pickupSpot ? (
                <>
                  <dt style={{ fontWeight: 600, color: "var(--ink-muted)" }}>
                    Pickup spot
                  </dt>
                  <dd style={{ margin: 0 }}>{listing.pickupSpot}</dd>
                </>
              ) : null}
            </dl>

            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: "100%" }}
              aria-pressed={listing.isFavorited}
              disabled={favBusy}
              onClick={handleToggleFavorite}
            >
              <Heart
                size={17}
                fill={listing.isFavorited ? "currentColor" : "none"}
                aria-hidden="true"
              />
              {listing.isFavorited
                ? `Saved (${listing.favoriteCount})`
                : `Save to Favorites (${listing.favoriteCount})`}
            </button>
          </div>

          {/* Seller Privacy Card */}
          <div className="panel">
            <h2 style={{ fontSize: "1.1rem", marginBlockEnd: "0.45rem" }}>
              Posted by {listing.seller.name}
            </h2>
            <p style={{ margin: "0 0 0.75rem", color: "var(--ink-muted)", fontSize: "0.9rem" }}>
              {listing.seller.hostelBlock} · {listing.seller.campus}
            </p>
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                alignItems: "flex-start",
                fontSize: "0.85rem",
                color: "var(--teal)",
                background: "var(--teal-soft)",
                padding: "0.65rem 0.8rem",
                borderRadius: "8px",
              }}
            >
              <Lock size={16} style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
              <span>
                Seller email, room number, and contact handle stay private by default
                and are only revealed if the seller accepts your request.
              </span>
            </div>
          </div>

          {/* Owner Controls OR Buyer Request Box */}
          {isOwner ? (
            <div className="panel">
              <h2 style={{ fontSize: "1.15rem", marginBlockEnd: "0.65rem" }}>
                Manage your listing
              </h2>

              {ownerMessage ? (
                <div className="alert alert-info" role="status">
                  {ownerMessage}
                </div>
              ) : null}

              <div className="field">
                <label htmlFor="owner-status">Listing status</label>
                <select
                  id="owner-status"
                  value={listing.status}
                  disabled={statusBusy}
                  onChange={(e) =>
                    void handleStatusChange(e.target.value as ListingStatus)
                  }
                >
                  {LISTING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <Link
                  href={`/listings/${listing.id}/edit`}
                  className="btn btn-secondary btn-sm"
                >
                  <Edit3 size={15} aria-hidden="true" />
                  Edit Details
                </Link>
                <Link
                  href="/dashboard?tab=incoming"
                  className="btn btn-teal btn-sm"
                >
                  Requests ({listing.activeRequestCount ?? 0})
                </Link>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => deleteDialogRef.current?.showModal()}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Delete
                </button>
              </div>

              <dialog
                ref={deleteDialogRef}
                aria-labelledby="delete-listing-title"
              >
                <h1 id="delete-listing-title" style={{ fontSize: "1.35rem" }}>
                  Delete this listing?
                </h1>
                <p style={{ color: "var(--ink-muted)" }}>
                  This permanently removes <strong>{listing.title}</strong> and its
                  pending requests.
                </p>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "0.6rem",
                    marginBlockStart: "1.25rem",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    autoFocus
                    onClick={() => deleteDialogRef.current?.close()}
                  >
                    Keep Listing
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={deleteBusy}
                    onClick={() => void handleDelete()}
                  >
                    {deleteBusy ? "Deleting..." : "Delete Listing"}
                  </button>
                </div>
              </dialog>
            </div>
          ) : (
            <div className="panel">
              <h2 style={{ fontSize: "1.15rem", marginBlockEnd: "0.65rem" }}>
                Request this item
              </h2>

              {reqSuccess ? (
                <div className="alert alert-info" role="status">
                  {reqSuccess}
                </div>
              ) : null}
              {reqError ? (
                <div className="alert alert-error" role="alert">
                  {reqError}
                </div>
              ) : null}

              {!user ? (
                <div>
                  <p style={{ color: "var(--ink-muted)", marginBlockStart: 0 }}>
                    Sign in with your campus account to send a pickup or rental
                    request.
                  </p>
                  <Link
                    href={`/auth/login?next=${encodeURIComponent(`/listings/${listing.id}`)}`}
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                  >
                    Sign in to Request
                  </Link>
                </div>
              ) : hasActiveRequest && viewerRequest ? (
                <div>
                  <div
                    className={`alert ${
                      viewerRequest.status === "accepted" ? "alert-info" : "alert-warn"
                    }`}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 700 }}>
                      <CheckCircle2 size={17} aria-hidden="true" />
                      Request status: {viewerRequest.status.toUpperCase()}
                    </div>
                    <p style={{ margin: "0.35rem 0 0" }}>
                      Your message: &ldquo;{viewerRequest.message}&rdquo;
                    </p>
                    {viewerRequest.sellerNote ? (
                      <p style={{ margin: "0.35rem 0 0" }}>
                        <strong>Seller note:</strong> {viewerRequest.sellerNote}
                      </p>
                    ) : null}
                  </div>

                  {viewerRequest.status === "accepted" && viewerRequest.sellerContact ? (
                    <div
                      style={{
                        padding: "0.85rem",
                        borderRadius: "10px",
                        background: "var(--sage-soft)",
                        color: "#1b4d31",
                        marginBlockEnd: "0.85rem",
                      }}
                    >
                      <strong>Shared Seller Contact Details:</strong>
                      <div style={{ fontSize: "0.92rem", marginTop: "0.3rem" }}>
                        Email: {viewerRequest.sellerContact.email}
                      </div>
                      {viewerRequest.sellerContact.contactHandle ? (
                        <div style={{ fontSize: "0.92rem" }}>
                          Handle: {viewerRequest.sellerContact.contactHandle}
                        </div>
                      ) : null}
                      {viewerRequest.sellerContact.roomLabel ? (
                        <div style={{ fontSize: "0.92rem" }}>
                          Room: {viewerRequest.sellerContact.roomLabel}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={reqBusy}
                    onClick={() => void handleWithdrawRequest()}
                  >
                    {reqBusy ? "Withdrawing..." : "Withdraw Request"}
                  </button>
                </div>
              ) : listing.status !== "available" ? (
                <p style={{ color: "var(--ink-muted)", margin: 0 }}>
                  This listing is currently <strong>{STATUS_LABELS[listing.status]}</strong>{" "}
                  and not accepting new requests.
                </p>
              ) : (
                <form onSubmit={handleSendRequest}>
                  <div className="field">
                    <label htmlFor="req-message">
                      Message to seller <span aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="req-message"
                      required
                      minLength={5}
                      maxLength={600}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Hi! Can I pick this up today after 6 PM near your hostel?"
                      style={{ minBlockSize: "90px" }}
                    />
                  </div>

                  {listing.listingType === "rent" ? (
                    <div className="field">
                      <label htmlFor="req-duration">Intended rental duration</label>
                      <input
                        id="req-duration"
                        type="text"
                        maxLength={60}
                        value={rentalDuration}
                        onChange={(e) => setRentalDuration(e.target.value)}
                        placeholder="e.g. 2 months (until May)"
                      />
                    </div>
                  ) : listing.listingType === "sell" ? (
                    <div className="field">
                      <label htmlFor="req-offer">Offer price in ₹ (optional)</label>
                      <input
                        id="req-offer"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={500000}
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        placeholder={`Listed at ₹${listing.priceInr}`}
                      />
                    </div>
                  ) : null}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                    disabled={reqBusy}
                  >
                    <Send size={16} aria-hidden="true" />
                    {reqBusy ? "Sending request..." : "Send Buyer Request"}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
