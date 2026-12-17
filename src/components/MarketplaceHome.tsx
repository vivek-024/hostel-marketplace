"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  CAMPUSES,
  CATEGORY_LABELS,
  HOSTEL_BLOCKS,
  LISTING_CATEGORIES,
} from "@/lib/constants";
import type { ListingDTO } from "@/lib/marketplace";
import { useAuth } from "./AuthContext";
import { ListingCard } from "./ListingCard";

interface MarketplaceHomeProps {
  initialListings: ListingDTO[];
  initialError?: string | null;
}

interface AiSearchResponse {
  interpretedIntent: string;
  aiUsed: boolean;
  aiStatus: "ok" | "missing_key" | "provider_error";
  notice: string;
  model: string | null;
  results: Array<{ listing: ListingDTO; reason: string }>;
}

export function MarketplaceHome({
  initialListings,
  initialError = null,
}: MarketplaceHomeProps) {
  const { user } = useAuth();
  const router = useRouter();

  const [listings, setListings] = useState<ListingDTO[]>(initialListings);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  // Classic filter state
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [campus, setCampus] = useState("all");
  const [hostelBlock, setHostelBlock] = useState("all");
  const [statusFilter, setStatusFilter] = useState("available");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");

  // AI search state
  const [aiQuery, setAiQuery] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiSearchResponse | null>(null);

  // Favorite state
  const [favBusyId, setFavBusyId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const fetchFilteredListings = useCallback(
    async (overrides?: Partial<Record<string, string>>) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        const nextQ = overrides?.q ?? q;
        const nextType = overrides?.type ?? type;
        const nextCat = overrides?.category ?? category;
        const nextCampus = overrides?.campus ?? campus;
        const nextHostel = overrides?.hostelBlock ?? hostelBlock;
        const nextStatus = overrides?.statusFilter ?? statusFilter;
        const nextMax = overrides?.maxPrice ?? maxPrice;
        const nextSort = overrides?.sort ?? sort;

        if (nextQ.trim()) params.set("q", nextQ.trim());
        if (nextType !== "all") params.set("type", nextType);
        if (nextCat !== "all") params.set("category", nextCat);
        if (nextCampus !== "all") params.set("campus", nextCampus);
        if (nextHostel !== "all") params.set("hostelBlock", nextHostel);
        if (nextStatus !== "all") params.set("status", nextStatus);
        else params.set("status", "all");
        if (nextMax.trim()) params.set("maxPrice", nextMax.trim());
        if (nextSort !== "newest") params.set("sort", nextSort);

        const res = await fetch(`/api/listings?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          listings?: ListingDTO[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Failed to load listings.");
        }
        setListings(data.listings ?? []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load campus listings."
        );
      } finally {
        setLoading(false);
      }
    },
    [q, type, category, campus, hostelBlock, statusFilter, maxPrice, sort]
  );

  // Sync favorite status when user logs in/out
  const prevUserIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (prevUserIdRef.current === undefined) {
      prevUserIdRef.current = user?.id ?? "";
      return;
    }
    const nextId = user?.id ?? "";
    if (prevUserIdRef.current === nextId) return;
    prevUserIdRef.current = nextId;

    let active = true;
    fetch("/api/listings?status=available", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { listings?: ListingDTO[] } | null) => {
        if (active && data?.listings) {
          setListings(data.listings);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [user?.id]);

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAiResult(null);
    void fetchFilteredListings();
  }

  function handleClearFilters() {
    setQ("");
    setType("all");
    setCategory("all");
    setCampus("all");
    setHostelBlock("all");
    setStatusFilter("available");
    setMaxPrice("");
    setSort("newest");
    setAiResult(null);
    setAiError(null);
    void fetchFilteredListings({
      q: "",
      type: "all",
      category: "all",
      campus: "all",
      hostelBlock: "all",
      statusFilter: "available",
      maxPrice: "",
      sort: "newest",
    });
  }

  async function handleAiSearch(e: React.FormEvent) {
    e.preventDefault();
    if (aiQuery.trim().length < 2) {
      setAiError("Enter at least 2 characters to ask the campus search assistant.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: aiQuery.trim() }),
      });
      const data = (await res.json()) as AiSearchResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "AI search failed.");
      }
      setAiResult(data);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Could not run smart search."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleToggleFavorite(
    listingId: string,
    currentlyFavorited: boolean
  ) {
    if (!user) {
      setStatusBanner("Sign in to save items to your favorites.");
      router.push(`/auth/login?next=${encodeURIComponent("/")}`);
      return;
    }
    setFavBusyId(listingId);
    try {
      const res = await fetch(`/api/favorites/${listingId}`, {
        method: currentlyFavorited ? "DELETE" : "POST",
      });
      const data = (await res.json()) as {
        favorited?: boolean;
        favoriteCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not update favorite.");
      }
      const applyUpdate = (item: ListingDTO): ListingDTO =>
        item.id === listingId
          ? {
              ...item,
              isFavorited: Boolean(data.favorited),
              favoriteCount: data.favoriteCount ?? item.favoriteCount,
            }
          : item;

      setListings((prev) => prev.map(applyUpdate));
      setAiResult((prev) =>
        prev
          ? {
              ...prev,
              results: prev.results.map((r) => ({
                ...r,
                listing: applyUpdate(r.listing),
              })),
            }
          : null
      );
    } catch (err) {
      setStatusBanner(
        err instanceof Error ? err.message : "Failed to update favorite."
      );
    } finally {
      setFavBusyId(null);
    }
  }

  const displayedItems = aiResult
    ? aiResult.results.map((r) => ({ listing: r.listing, reason: r.reason }))
    : listings.map((listing) => ({ listing, reason: undefined }));

  return (
    <>
      <section className="hero-band">
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              Campus Hostel Exchange
            </div>
            <h1 className="hero-title">
              Pass on dorm gear, rent for the semester, or grab essentials next door.
            </h1>
            <p className="hero-subtitle">
              Built for students across hostels. Browse openly without an account,
              save favorites, and send pickup requests while keeping seller contact
              details private until you accept.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <Link href="/sell" className="btn btn-primary">
                <PlusCircle size={18} aria-hidden="true" />
                List an Item
              </Link>
              <a href="#catalog" className="btn btn-secondary">
                Explore {listings.length} Campus Items
              </a>
            </div>
          </div>

          <div className="ai-search-panel">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.5rem",
                marginBlockEnd: "0.55rem",
              }}
            >
              <span className="pill pill-ai">
                <Sparkles size={13} aria-hidden="true" />
                AI Natural-Language Search
              </span>
              <span style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
                Server-side assistant
              </span>
            </div>

            <form onSubmit={handleAiSearch}>
              <label
                htmlFor="ai-nl-search"
                style={{
                  display: "block",
                  fontWeight: 600,
                  fontSize: "0.92rem",
                  marginBlockEnd: "0.45rem",
                }}
              >
                Describe what you need in plain English
              </label>
              <div className="ai-search-row">
                <input
                  id="ai-nl-search"
                  type="search"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder="e.g. kettle or lamp under 500 to rent or buy"
                />
                <button
                  type="submit"
                  className="btn btn-teal"
                  disabled={aiLoading}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  {aiLoading ? "Finding..." : "Ask AI"}
                </button>
              </div>
            </form>

            <div
              style={{
                display: "flex",
                gap: "0.45rem",
                flexWrap: "wrap",
                marginBlockStart: "0.75rem",
              }}
            >
              {[
                "lamp under 500",
                "rent kettle or fridge",
                "free CS textbooks",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{
                    border: "1px solid var(--border)",
                    fontSize: "0.78rem",
                    minBlockSize: "32px",
                    padding: "0.25rem 0.6rem",
                  }}
                  onClick={() => setAiQuery(sample)}
                >
                  {sample}
                </button>
              ))}
            </div>

            {aiError ? (
              <div
                className="alert alert-error"
                role="status"
                style={{ marginBlockStart: "0.75rem", marginBlockEnd: 0 }}
              >
                {aiError}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section id="catalog" className="container" style={{ paddingBlockStart: "0.5rem" }}>
        {statusBanner ? (
          <div className="alert alert-info" role="status" style={{ marginBlockStart: "1rem" }}>
            {statusBanner}
          </div>
        ) : null}

        <search>
          <form className="filter-bar" onSubmit={handleFilterSubmit}>
            <div className="filter-grid">
              <div className="field" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="filter-q">Keyword search</label>
                <input
                  id="filter-q"
                  name="q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Title, description, hostel, tag..."
                />
              </div>

              <div className="field" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="filter-type">Listing type</label>
                <select
                  id="filter-type"
                  name="type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option value="all">All types</option>
                  <option value="sell">For Sale</option>
                  <option value="rent">For Rent</option>
                  <option value="free">Give Away (Free)</option>
                </select>
              </div>

              <div className="field" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="filter-category">Category</label>
                <select
                  id="filter-category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {LISTING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="filter-hostel">Hostel block</label>
                <select
                  id="filter-hostel"
                  name="hostelBlock"
                  value={hostelBlock}
                  onChange={(e) => setHostelBlock(e.target.value)}
                >
                  <option value="all">All hostels</option>
                  {HOSTEL_BLOCKS.map((block) => (
                    <option key={block} value={block}>
                      {block}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="filter-campus">Campus</label>
                <select
                  id="filter-campus"
                  name="campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                >
                  <option value="all">All campuses</option>
                  {CAMPUSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  <Search size={16} aria-hidden="true" />
                  Apply
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleClearFilters}
                >
                  Reset
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                alignItems: "center",
                marginBlockStart: "0.85rem",
                paddingBlockStart: "0.85rem",
                borderTop: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <label htmlFor="filter-max-price" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  Max ₹
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  style={{ width: "110px", minBlockSize: "38px", padding: "0.35rem 0.6rem" }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <label htmlFor="filter-status" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  Status
                </label>
                <select
                  id="filter-status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ width: "auto", minBlockSize: "38px", padding: "0.35rem 0.6rem" }}
                >
                  <option value="available">Available only</option>
                  <option value="reserved">Reserved</option>
                  <option value="all">Include reserved &amp; completed</option>
                </select>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <label htmlFor="filter-sort" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                  Sort
                </label>
                <select
                  id="filter-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  style={{ width: "auto", minBlockSize: "38px", padding: "0.35rem 0.6rem" }}
                >
                  <option value="newest">Newest first</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </form>
        </search>

        {aiResult ? (
          <div className="alert alert-ai" role="status">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong>
                  {aiResult.aiUsed ? "AI Search Matches" : "Smart Keyword Fallback"}:
                </strong>{" "}
                {aiResult.interpretedIntent}
                <div style={{ fontSize: "0.84rem", marginTop: "0.2rem" }}>
                  {aiResult.notice}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAiResult(null)}
              >
                <X size={14} aria-hidden="true" />
                Back to all listings
              </button>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="panel" role="alert" style={{ marginBlockEnd: "2rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", color: "var(--danger)" }}>
              <AlertCircle size={20} aria-hidden="true" />
              <strong>Unable to load marketplace listings</strong>
            </div>
            <p style={{ color: "var(--ink-muted)", marginBlock: "0.5rem 1rem" }}>{error}</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void fetchFilteredListings()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="listings-grid" aria-label="Loading listings">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="listing-card" style={{ padding: "1rem", gap: "0.75rem" }}>
                <div className="skeleton" style={{ height: "180px", width: "100%" }} />
                <div className="skeleton" style={{ height: "22px", width: "75%" }} />
                <div className="skeleton" style={{ height: "42px", width: "100%" }} />
                <div className="skeleton" style={{ height: "28px", width: "45%" }} />
              </div>
            ))}
          </div>
        ) : !error && displayedItems.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "3rem 1.5rem", marginBlockEnd: "3rem" }}>
            <h2 style={{ fontSize: "1.4rem", marginBlockEnd: "0.5rem" }}>
              No matching campus items found
            </h2>
            <p style={{ color: "var(--ink-muted)", maxWidth: "46ch", margin: "0 auto 1.25rem" }}>
              Try clearing your filters, searching a broader category, or posting a
              request-friendly listing for your hostel block.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary" onClick={handleClearFilters}>
                Clear all filters
              </button>
              <Link href="/sell" className="btn btn-primary">
                Post an item
              </Link>
            </div>
          </div>
        ) : (
          <div className="listings-grid">
            {displayedItems.map(({ listing, reason }) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                aiReason={reason}
                onToggleFavorite={handleToggleFavorite}
                favoriteBusy={favBusyId === listing.id}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
