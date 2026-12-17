"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { PackagePlus, Shield, Trash2, Users } from "lucide-react";
import { LISTING_STATUSES, STATUS_LABELS, type ListingStatus } from "@/lib/constants";
import type { ListingDTO } from "@/lib/marketplace";
import { useAuth } from "@/components/AuthContext";
import { formatInr } from "@/components/ListingCard";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
  campus: string;
  hostelBlock: string;
  createdAt: string;
}

interface AdminStats {
  usersCount: number;
  listingsCount: number;
  availableListingsCount: number;
  totalRequests: number;
  pendingRequests: number;
  acceptedRequests: number;
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [listings, setListings] = useState<ListingDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    const data = (await res.json()) as {
      stats?: AdminStats;
      users?: AdminUserRow[];
      listings?: ListingDTO[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Could not load admin overview.");
    }
    setStats(data.stats ?? null);
    setUsers(data.users ?? []);
    setListings(data.listings ?? []);
  }, []);

  useEffect(() => {
    if (!user || user.role !== "admin") return;
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          stats?: AdminStats;
          users?: AdminUserRow[];
          listings?: ListingDTO[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || "Could not load admin overview.");
        }
        setStats(data.stats ?? null);
        setUsers(data.users ?? []);
        setListings(data.listings ?? []);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load admin console.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading) {
    return (
      <div className="container" style={{ paddingBlock: "2.5rem" }}>
        <div className="skeleton" style={{ height: "220px" }} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container" style={{ paddingBlock: "3rem", maxWidth: "560px" }}>
        <div className="panel">
          <h1>Sign in for Admin Console</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Sign in with an administrator account to moderate listings and manage roles.
          </p>
          <Link href="/auth/login?next=/admin" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="container" style={{ paddingBlock: "3rem", maxWidth: "560px" }}>
        <div className="panel">
          <h1>Administrator access required</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Your account ({user.email}) has standard student access. Only configured
            marketplace administrators can view this page.
          </p>
          <Link href="/" className="btn btn-secondary">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  async function handleListingStatus(listingId: string, status: ListingStatus) {
    setBusyId(listingId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Update failed.");
      await fetchOverview();
      setNotice(`Listing updated to ${STATUS_LABELS[status]}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update listing.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteListing(listingId: string, title: string) {
    setBusyId(listingId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/listings/${listingId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      await fetchOverview();
      setNotice(`Removed listing "${title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete listing.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(userId: string, role: "student" | "admin") {
    setBusyId(userId);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Role update failed.");
      await fetchOverview();
      setNotice(`Updated user role to ${role}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSeedCatalog() {
    setBusyId("seed-catalog");
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to load sample catalog.");
      await fetchOverview();
      setNotice(data.message || "Sample hostel catalog loaded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample catalog.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="container" style={{ paddingBlock: "2rem 3rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "1rem",
          marginBlockEnd: "1.5rem",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBlockEnd: "0.35rem" }}>
            <Shield size={24} color="var(--accent)" aria-hidden="true" />
            <h1 style={{ margin: 0, fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>
              Admin Moderation Console
            </h1>
          </div>
          <p style={{ color: "var(--ink-muted)", margin: 0 }}>
            Signed in as admin <strong>{user.email}</strong>. Manage marketplace
            listings and student/admin roles.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-teal btn-sm"
          disabled={busyId === "seed-catalog"}
          onClick={() => void handleSeedCatalog()}
        >
          <PackagePlus size={16} aria-hidden="true" />
          {busyId === "seed-catalog"
            ? "Loading catalog..."
            : "Load 16 Hostel Sample Items"}
        </button>
      </div>

      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="skeleton" style={{ height: "200px" }} />
      ) : (
        <>
          {stats ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "1rem",
                marginBlockEnd: "2rem",
              }}
            >
              <div className="panel">
                <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>Users</div>
                <div className="mono" style={{ fontSize: "1.7rem", fontWeight: 700 }}>
                  {stats.usersCount}
                </div>
              </div>
              <div className="panel">
                <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                  Listings ({stats.availableListingsCount} active)
                </div>
                <div className="mono" style={{ fontSize: "1.7rem", fontWeight: 700 }}>
                  {stats.listingsCount}
                </div>
              </div>
              <div className="panel">
                <div style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                  Requests ({stats.pendingRequests} pending)
                </div>
                <div className="mono" style={{ fontSize: "1.7rem", fontWeight: 700 }}>
                  {stats.totalRequests}
                </div>
              </div>
            </div>
          ) : null}

          <section aria-labelledby="mod-listings-heading" style={{ marginBlockEnd: "2.25rem" }}>
            <h2 id="mod-listings-heading" style={{ fontSize: "1.4rem", marginBlockEnd: "0.85rem" }}>
              Listings Moderation ({listings.length})
            </h2>
            {listings.length === 0 ? (
              <div className="panel">No listings in database yet.</div>
            ) : (
              <div style={{ display: "grid", gap: "0.85rem" }}>
                {listings.map((item) => (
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
                        style={{ fontWeight: 700, color: "var(--ink)" }}
                      >
                        {item.title}
                      </Link>
                      <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                        Seller: {item.seller.name} ({item.hostelBlock}) ·{" "}
                        {item.listingType === "free" ? "Free" : formatInr(item.priceInr)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <select
                        aria-label={`Moderate status for ${item.title}`}
                        value={item.status}
                        disabled={busyId === item.id}
                        onChange={(e) =>
                          void handleListingStatus(item.id, e.target.value as ListingStatus)
                        }
                        style={{ width: "auto", minBlockSize: "40px" }}
                      >
                        {LISTING_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteListing(item.id, item.title)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="mod-users-heading">
            <h2
              id="mod-users-heading"
              style={{
                fontSize: "1.4rem",
                marginBlockEnd: "0.85rem",
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <Users size={20} aria-hidden="true" />
              Users &amp; Roles ({users.length})
            </h2>
            <div style={{ display: "grid", gap: "0.75rem" }}>
              {users.map((u) => (
                <div
                  key={u.id}
                  className="panel"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <strong>{u.name}</strong>{" "}
                    <span className="pill" style={{ background: u.role === "admin" ? "var(--accent-soft)" : "var(--bg-subtle)", color: u.role === "admin" ? "var(--accent-hover)" : "var(--ink-muted)" }}>
                      {u.role.toUpperCase()}
                    </span>
                    <div style={{ fontSize: "0.86rem", color: "var(--ink-muted)" }}>
                      {u.email} · {u.hostelBlock}, {u.campus}
                    </div>
                  </div>
                  <select
                    aria-label={`Role for ${u.email}`}
                    value={u.role}
                    disabled={busyId === u.id || u.id === user.id}
                    onChange={(e) =>
                      void handleRoleChange(u.id, e.target.value as "student" | "admin")
                    }
                    style={{ width: "auto", minBlockSize: "40px" }}
                  >
                    <option value="student">Student</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
