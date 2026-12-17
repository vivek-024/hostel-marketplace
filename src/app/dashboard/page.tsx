"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import {
  Check,
  Edit3,
  Heart,
  Inbox,
  Package,
  PlusCircle,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import {
  CAMPUSES,
  HOSTEL_BLOCKS,
  LISTING_STATUSES,
  STATUS_LABELS,
  type ListingStatus,
} from "@/lib/constants";
import type { ListingDTO, RequestDTO } from "@/lib/marketplace";
import { useAuth, type ClientUser } from "@/components/AuthContext";
import { ListingCard, formatInr } from "@/components/ListingCard";

type TabId = "listings" | "incoming" | "sent" | "favorites" | "profile";

function isValidTab(val: string | null): val is TabId {
  return (
    val === "listings" ||
    val === "incoming" ||
    val === "sent" ||
    val === "favorites" ||
    val === "profile"
  );
}

function ProfileForm({
  user,
  onSaved,
  onError,
}: {
  user: ClientUser;
  onSaved: (updated: ClientUser) => void;
  onError: (msg: string) => void;
}) {
  const [profileName, setProfileName] = useState(user.name);
  const [profileCampus, setProfileCampus] = useState(user.campus);
  const [profileHostel, setProfileHostel] = useState(user.hostelBlock);
  const [profileRoom, setProfileRoom] = useState(user.roomLabel);
  const [profileHandle, setProfileHandle] = useState(user.contactHandle);
  const [profileSaving, setProfileSaving] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName,
          campus: profileCampus,
          hostelBlock: profileHostel,
          roomLabel: profileRoom,
          contactHandle: profileHandle,
        }),
      });
      const data = (await res.json()) as { user?: ClientUser; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Could not update profile.");
      }
      onSaved(data.user);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  return (
    <form className="panel" style={{ maxWidth: "620px" }} onSubmit={handleSaveProfile}>
      <h2 style={{ marginBlockEnd: "0.4rem" }}>Account &amp; Privacy Settings</h2>
      <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem" }}>
        Only your <strong>Name</strong>, <strong>Campus</strong>, and{" "}
        <strong>Hostel Block</strong> are visible on public listings. Your email,
        room label, and contact handle stay hidden unless you accept a request and
        choose to share contact info.
      </p>

      <div className="field">
        <label htmlFor="prof-name">Full name</label>
        <input
          id="prof-name"
          type="text"
          required
          minLength={2}
          value={profileName}
          onChange={(e) => setProfileName(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="prof-campus">Campus</label>
        <select
          id="prof-campus"
          value={profileCampus}
          onChange={(e) => setProfileCampus(e.target.value)}
        >
          {CAMPUSES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="prof-hostel">Hostel block</label>
        <select
          id="prof-hostel"
          value={profileHostel}
          onChange={(e) => setProfileHostel(e.target.value)}
        >
          {HOSTEL_BLOCKS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="prof-room">Room label (private until shared)</label>
        <input
          id="prof-room"
          type="text"
          maxLength={40}
          value={profileRoom}
          onChange={(e) => setProfileRoom(e.target.value)}
          placeholder="e.g. B-214"
        />
      </div>

      <div className="field">
        <label htmlFor="prof-handle">
          Preferred contact handle (private until shared)
        </label>
        <input
          id="prof-handle"
          type="text"
          maxLength={80}
          value={profileHandle}
          onChange={(e) => setProfileHandle(e.target.value)}
          placeholder="e.g. @username on Telegram or WhatsApp note"
        />
      </div>

      <button type="submit" className="btn btn-primary" disabled={profileSaving}>
        {profileSaving ? "Saving..." : "Save Profile"}
      </button>
    </form>
  );
}

function DashboardContent() {
  const { user, loading: authLoading, setUser } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get("tab");
  const tab: TabId = isValidTab(tabParam) ? tabParam : "listings";

  const [myListings, setMyListings] = useState<ListingDTO[]>([]);
  const [favorites, setFavorites] = useState<ListingDTO[]>([]);
  const [requests, setRequests] = useState<RequestDTO[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [shareContactMap, setShareContactMap] = useState<Record<string, boolean>>({});
  const [sellerNoteMap, setSellerNoteMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const reloadDashboard = useCallback(async () => {
    const [lRes, fRes, rRes] = await Promise.all([
      fetch("/api/listings?mine=true&status=all", { cache: "no-store" }),
      fetch("/api/favorites", { cache: "no-store" }),
      fetch("/api/requests?scope=all", { cache: "no-store" }),
    ]);
    const [lData, fData, rData] = await Promise.all([
      lRes.json() as Promise<{ listings?: ListingDTO[]; error?: string }>,
      fRes.json() as Promise<{ listings?: ListingDTO[]; error?: string }>,
      rRes.json() as Promise<{ requests?: RequestDTO[]; error?: string }>,
    ]);
    if (!lRes.ok) throw new Error(lData.error || "Failed to load listings.");
    if (!fRes.ok) throw new Error(fData.error || "Failed to load favorites.");
    if (!rRes.ok) throw new Error(rData.error || "Failed to load requests.");

    setMyListings(lData.listings ?? []);
    setFavorites(fData.listings ?? []);
    setRequests(rData.requests ?? []);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      fetch("/api/listings?mine=true&status=all", { cache: "no-store" }),
      fetch("/api/favorites", { cache: "no-store" }),
      fetch("/api/requests?scope=all", { cache: "no-store" }),
    ])
      .then(async ([lRes, fRes, rRes]) => {
        const [lData, fData, rData] = await Promise.all([
          lRes.json() as Promise<{ listings?: ListingDTO[]; error?: string }>,
          fRes.json() as Promise<{ listings?: ListingDTO[]; error?: string }>,
          rRes.json() as Promise<{ requests?: RequestDTO[]; error?: string }>,
        ]);
        if (!active) return;
        if (!lRes.ok) throw new Error(lData.error || "Failed to load listings.");
        if (!fRes.ok) throw new Error(fData.error || "Failed to load favorites.");
        if (!rRes.ok) throw new Error(rData.error || "Failed to load requests.");
        setMyListings(lData.listings ?? []);
        setFavorites(fData.listings ?? []);
        setRequests(rData.requests ?? []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard.");
        }
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  function selectTab(nextTab: TabId) {
    router.replace(`/dashboard?tab=${nextTab}`, { scroll: false });
  }

  if (authLoading) {
    return (
      <div className="container" style={{ paddingBlock: "2.5rem" }}>
        <div className="skeleton" style={{ height: "220px" }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container" style={{ paddingBlock: "3rem", maxWidth: "600px" }}>
        <div className="panel">
          <h1>Sign in to open My Hub</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Manage your listings, saved favorites, incoming buyer requests, and
            private contact settings.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link href="/auth/login?next=/dashboard" className="btn btn-primary">
              Sign in
            </Link>
            <Link href="/auth/register?next=/dashboard" className="btn btn-secondary">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const incomingRequests = requests.filter((r) => r.seller.id === user.id);
  const sentRequests = requests.filter((r) => r.buyer.id === user.id);

  async function handleStatusUpdate(listingId: string, status: ListingStatus) {
    setBusyId(listingId);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { listing?: ListingDTO; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || "Could not update status.");
      }
      setMyListings((prev) =>
        prev.map((l) => (l.id === listingId ? data.listing! : l))
      );
      setActionNotice(`Listing updated to ${STATUS_LABELS[status]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRequestAction(
    requestId: string,
    action: "accept" | "decline" | "withdraw"
  ) {
    setBusyId(requestId);
    setActionNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          sellerNote: sellerNoteMap[requestId] ?? "",
          shareContact: shareContactMap[requestId] ?? true,
          reserveListing: action === "accept",
        }),
      });
      const data = (await res.json()) as { request?: RequestDTO; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Action failed.");
      }
      await reloadDashboard();
      setActionNotice(
        action === "accept"
          ? "Request accepted! Listing marked Reserved."
          : action === "decline"
            ? "Request declined."
            : "Request withdrawn."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update request.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveFavorite(listingId: string) {
    await fetch(`/api/favorites/${listingId}`, { method: "DELETE" });
    setFavorites((prev) => prev.filter((f) => f.id !== listingId));
  }

  return (
    <div className="container" style={{ paddingBlock: "2rem 3rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "1rem",
          marginBlockEnd: "1.25rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)", marginBottom: "0.25rem" }}>
            {user.name}&apos;s Campus Hub
          </h1>
          <p style={{ margin: 0, color: "var(--ink-muted)" }}>
            {user.hostelBlock} · {user.campus}
          </p>
        </div>
        <Link href="/sell" className="btn btn-primary">
          <PlusCircle size={17} aria-hidden="true" />
          Post New Listing
        </Link>
      </div>

      <div className="tablist" role="tablist" aria-label="Dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "listings"}
          className="tab-btn"
          onClick={() => selectTab("listings")}
        >
          <Package size={16} aria-hidden="true" />
          My Listings ({myListings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "incoming"}
          className="tab-btn"
          onClick={() => selectTab("incoming")}
        >
          <Inbox size={16} aria-hidden="true" />
          Incoming ({incomingRequests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sent"}
          className="tab-btn"
          onClick={() => selectTab("sent")}
        >
          <Send size={16} aria-hidden="true" />
          Sent ({sentRequests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "favorites"}
          className="tab-btn"
          onClick={() => selectTab("favorites")}
        >
          <Heart size={16} aria-hidden="true" />
          Favorites ({favorites.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "profile"}
          className="tab-btn"
          onClick={() => selectTab("profile")}
        >
          <UserCheck size={16} aria-hidden="true" />
          Profile &amp; Privacy
        </button>
      </div>

      {actionNotice ? (
        <div className="alert alert-info" role="status">
          {actionNotice}
        </div>
      ) : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {loadingData ? <div className="skeleton" style={{ height: "180px" }} /> : null}

      {!loadingData && tab === "listings" ? (
        myListings.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <h2>You haven&apos;t posted any listings yet</h2>
            <p style={{ color: "var(--ink-muted)" }}>
              Sell unused books, rent appliances for the semester, or pass along
              free dorm gear.
            </p>
            <Link href="/sell" className="btn btn-primary">
              Create your first listing
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "1rem" }}>
            {myListings.map((item) => (
              <article key={item.id} className="panel my-listing-row">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  style={{
                    width: "110px",
                    height: "82px",
                    objectFit: "cover",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <Link
                    href={`/listings/${item.id}`}
                    style={{
                      fontFamily: "var(--font-display), Georgia, serif",
                      fontSize: "1.12rem",
                      fontWeight: 700,
                      color: "var(--ink)",
                      textDecoration: "none",
                    }}
                  >
                    {item.title}
                  </Link>
                  <div style={{ fontSize: "0.88rem", color: "var(--ink-muted)", marginTop: "0.2rem" }}>
                    {item.listingType === "free" ? "Free" : formatInr(item.priceInr)} ·{" "}
                    {item.hostelBlock} · {item.activeRequestCount ?? 0} active request(s)
                  </div>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    aria-label={`Status for ${item.title}`}
                    value={item.status}
                    disabled={busyId === item.id}
                    onChange={(e) =>
                      void handleStatusUpdate(item.id, e.target.value as ListingStatus)
                    }
                    style={{ width: "auto", minBlockSize: "40px" }}
                  >
                    {LISTING_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <Link
                    href={`/listings/${item.id}/edit`}
                    className="btn btn-secondary btn-sm"
                  >
                    <Edit3 size={14} aria-hidden="true" />
                    Edit
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )
      ) : null}

      {!loadingData && tab === "incoming" ? (
        incomingRequests.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <h2>No incoming buyer requests yet</h2>
            <p style={{ color: "var(--ink-muted)" }}>
              When fellow students request one of your items, you can review and
              accept them here.
            </p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "1rem" }}>
            {incomingRequests.map((req) => (
              <article key={req.id} className="panel">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                    marginBlockEnd: "0.6rem",
                  }}
                >
                  <div>
                    <Link
                      href={`/listings/${req.listingId}`}
                      style={{ fontWeight: 700, color: "var(--ink)" }}
                    >
                      {req.listingTitle}
                    </Link>
                    <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                      From <strong>{req.buyer.name}</strong> ({req.buyer.hostelBlock},{" "}
                      {req.buyer.campus})
                    </div>
                  </div>
                  <span
                    className={`pill ${
                      req.status === "accepted"
                        ? "pill-available"
                        : req.status === "pending"
                          ? "pill-reserved"
                          : "pill-completed"
                    }`}
                  >
                    {req.status.toUpperCase()}
                  </span>
                </div>

                <p style={{ margin: "0.4rem 0", background: "var(--bg)", padding: "0.7rem", borderRadius: "8px" }}>
                  &ldquo;{req.message}&rdquo;
                </p>

                {req.offerPriceInr !== null ? (
                  <p style={{ margin: "0.3rem 0", fontSize: "0.88rem" }}>
                    <strong>Buyer offer:</strong> {formatInr(req.offerPriceInr)}
                  </p>
                ) : null}
                {req.rentalDuration ? (
                  <p style={{ margin: "0.3rem 0", fontSize: "0.88rem" }}>
                    <strong>Duration:</strong> {req.rentalDuration}
                  </p>
                ) : null}

                {req.status === "accepted" && req.buyerContact ? (
                  <div className="alert alert-info" style={{ marginBlockStart: "0.75rem", marginBlockEnd: 0 }}>
                    <strong>Buyer Contact:</strong> {req.buyerContact.email}
                    {req.buyerContact.contactHandle
                      ? ` · ${req.buyerContact.contactHandle}`
                      : ""}
                    {req.buyerContact.roomLabel
                      ? ` · Room ${req.buyerContact.roomLabel}`
                      : ""}
                  </div>
                ) : null}

                {req.status === "pending" ? (
                  <div style={{ marginBlockStart: "0.85rem", borderTop: "1px solid var(--border)", paddingTop: "0.85rem" }}>
                    <div className="field" style={{ marginBlockEnd: "0.65rem" }}>
                      <label htmlFor={`note-${req.id}`}>
                        Reply note to buyer (optional)
                      </label>
                      <input
                        id={`note-${req.id}`}
                        type="text"
                        value={sellerNoteMap[req.id] ?? ""}
                        onChange={(e) =>
                          setSellerNoteMap((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g. Meet at Hostel B Mess Porch at 6:30 PM"
                      />
                    </div>

                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        fontSize: "0.88rem",
                        marginBlockEnd: "0.75rem",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={shareContactMap[req.id] ?? true}
                        onChange={(e) =>
                          setShareContactMap((prev) => ({
                            ...prev,
                            [req.id]: e.target.checked,
                          }))
                        }
                      />
                      Share my email &amp; contact handle when I accept
                    </label>

                    <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => void handleRequestAction(req.id, "accept")}
                      >
                        <Check size={15} aria-hidden="true" />
                        Accept &amp; Reserve
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => void handleRequestAction(req.id, "decline")}
                      >
                        <X size={15} aria-hidden="true" />
                        Decline
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )
      ) : null}

      {!loadingData && tab === "sent" ? (
        sentRequests.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <h2>No sent requests yet</h2>
            <p style={{ color: "var(--ink-muted)" }}>
              Browse campus listings and send a pickup or rental request to a
              student seller.
            </p>
            <Link href="/" className="btn btn-primary">
              Browse Listings
            </Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "1rem" }}>
            {sentRequests.map((req) => (
              <article key={req.id} className="panel">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                  }}
                >
                  <div>
                    <Link
                      href={`/listings/${req.listingId}`}
                      style={{ fontWeight: 700, color: "var(--ink)" }}
                    >
                      {req.listingTitle}
                    </Link>
                    <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                      Seller: {req.seller.name} ({req.seller.hostelBlock})
                    </div>
                  </div>
                  <span
                    className={`pill ${
                      req.status === "accepted"
                        ? "pill-available"
                        : req.status === "pending"
                          ? "pill-reserved"
                          : "pill-completed"
                    }`}
                  >
                    {req.status.toUpperCase()}
                  </span>
                </div>

                <p style={{ margin: "0.6rem 0", fontSize: "0.92rem" }}>
                  Your message: &ldquo;{req.message}&rdquo;
                </p>

                {req.sellerNote ? (
                  <p style={{ margin: "0.35rem 0", fontSize: "0.9rem" }}>
                    <strong>Seller note:</strong> {req.sellerNote}
                  </p>
                ) : null}

                {req.status === "accepted" && req.sellerContact ? (
                  <div className="alert alert-info" style={{ marginBlockStart: "0.6rem" }}>
                    <strong>Seller Shared Contact:</strong> {req.sellerContact.email}
                    {req.sellerContact.contactHandle
                      ? ` · ${req.sellerContact.contactHandle}`
                      : ""}
                    {req.sellerContact.roomLabel
                      ? ` · Room ${req.sellerContact.roomLabel}`
                      : ""}
                  </div>
                ) : req.status === "pending" ? (
                  <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", margin: "0.35rem 0" }}>
                    Seller contact details remain private until accepted.
                  </p>
                ) : null}

                {req.status === "pending" || req.status === "accepted" ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginBlockStart: "0.75rem" }}
                    disabled={busyId === req.id}
                    onClick={() => void handleRequestAction(req.id, "withdraw")}
                  >
                    Withdraw Request
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        )
      ) : null}

      {!loadingData && tab === "favorites" ? (
        favorites.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
            <h2>No saved favorites yet</h2>
            <p style={{ color: "var(--ink-muted)" }}>
              Tap the heart icon on any listing to keep track of items you are
              considering.
            </p>
            <Link href="/" className="btn btn-primary">
              Explore Items
            </Link>
          </div>
        ) : (
          <div className="listings-grid">
            {favorites.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                onToggleFavorite={() => void handleRemoveFavorite(item.id)}
              />
            ))}
          </div>
        )
      ) : null}

      {!loadingData && tab === "profile" ? (
        <ProfileForm
          key={user.id}
          user={user}
          onSaved={(updated) => {
            setUser(updated);
            setError(null);
            setActionNotice("Profile and privacy settings saved.");
          }}
          onError={(msg) => setError(msg)}
        />
      ) : null}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingBlock: "2.5rem" }}>
          <div className="skeleton" style={{ height: "220px" }} />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
