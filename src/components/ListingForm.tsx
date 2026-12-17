"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Check, Sparkles, Upload, X } from "lucide-react";
import {
  CAMPUSES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  HOSTEL_BLOCKS,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_TYPE_LABELS,
  LISTING_TYPES,
  RENTAL_PERIOD_LABELS,
  RENTAL_PERIODS,
  type ListingCategory,
  type ListingCondition,
  type ListingType,
  type RentalPeriod,
} from "@/lib/constants";
import type { ListingDTO } from "@/lib/marketplace";
import { useAuth } from "./AuthContext";

const SAMPLE_PRESETS = [
  { label: "Desk Lamp", url: "/images/items/desk-lamp.jpg" },
  { label: "Kettle", url: "/images/items/electric-kettle.jpg" },
  { label: "Calculator", url: "/images/items/calculator.jpg" },
  { label: "Bicycle", url: "/images/items/bicycle.jpg" },
  { label: "Textbooks", url: "/images/items/textbooks.jpg" },
  { label: "Study Chair", url: "/images/items/study-chair.jpg" },
  { label: "Mini Fridge", url: "/images/items/mini-fridge.jpg" },
  { label: "Guitar", url: "/images/items/guitar.jpg" },
  { label: "Laptop", url: "/images/items/student-laptop.jpg" },
  { label: "Laundry Basket", url: "/images/items/laundry-basket.jpg" },
  { label: "Table Fan", url: "/images/items/table-fan.jpg" },
  { label: "Badminton", url: "/images/items/badminton.jpg" },
  { label: "Steam Iron", url: "/images/items/steam-iron.jpg" },
  { label: "Headphones", url: "/images/items/headphones.jpg" },
  { label: "Water Bottle", url: "/images/items/water-bottle.jpg" },
  { label: "Study Kit", url: "/images/items/coding-books-kit.jpg" },
];

interface AiDraftPreview {
  title: string;
  description: string;
  listingType: ListingType;
  category: ListingCategory;
  condition: ListingCondition;
  suggestedPriceInr: number;
  suggestedDepositInr: number;
  tags: string[];
  model: string;
  disclaimer: string;
}

interface ListingFormProps {
  mode: "create" | "edit";
  initialListing?: ListingDTO;
}

export function ListingForm({ mode, initialListing }: ListingFormProps) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [title, setTitle] = useState(initialListing?.title ?? "");
  const [description, setDescription] = useState(initialListing?.description ?? "");
  const [listingType, setListingType] = useState<ListingType>(
    initialListing?.listingType ?? "sell"
  );
  const [category, setCategory] = useState<ListingCategory>(
    initialListing?.category ?? "essentials"
  );
  const [condition, setCondition] = useState<ListingCondition>(
    initialListing?.condition ?? "good"
  );
  const [priceInr, setPriceInr] = useState<string>(
    initialListing ? String(initialListing.priceInr) : "450"
  );
  const [depositInr, setDepositInr] = useState<string>(
    initialListing ? String(initialListing.depositInr) : "0"
  );
  const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>(
    initialListing?.rentalPeriod ?? "month"
  );
  const [campus, setCampus] = useState(
    initialListing?.campus ?? user?.campus ?? CAMPUSES[0]
  );
  const [hostelBlock, setHostelBlock] = useState(
    initialListing?.hostelBlock ?? user?.hostelBlock ?? HOSTEL_BLOCKS[0]
  );
  const [pickupSpot, setPickupSpot] = useState(initialListing?.pickupSpot ?? "");
  const [imageUrl, setImageUrl] = useState(
    initialListing?.imageUrl ?? SAMPLE_PRESETS[0].url
  );
  const [tagsText, setTagsText] = useState(
    initialListing?.tags?.join(", ") ?? ""
  );

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // AI assistant state
  const [aiNotes, setAiNotes] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiDraftPreview | null>(null);

  // Submit state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="container" style={{ paddingBlock: "2.5rem" }}>
        <div className="skeleton" style={{ height: "240px", maxWidth: "740px" }} />
      </div>
    );
  }

  if (!user) {
    const nextPath =
      mode === "edit" && initialListing
        ? `/listings/${initialListing.id}/edit`
        : "/sell";
    return (
      <div className="container" style={{ paddingBlock: "3rem", maxWidth: "620px" }}>
        <div className="panel">
          <h1>Sign in to {mode === "edit" ? "edit your listing" : "post an item"}</h1>
          <p style={{ color: "var(--ink-muted)" }}>
            Listings are tied to your student account so buyers can send pickup
            requests while your personal contact details remain private.
          </p>
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link
              href={`/auth/login?next=${encodeURIComponent(nextPath)}`}
              className="btn btn-primary"
            >
              Sign in
            </Link>
            <Link
              href={`/auth/register?next=${encodeURIComponent(nextPath)}`}
              className="btn btn-secondary"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Image upload failed.");
      }
      setImageUrl(data.url);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Could not upload image."
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleGenerateDraft() {
    if (aiNotes.trim().length < 5) {
      setAiError("Enter at least a short phrase describing your item.");
      return;
    }
    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/draft-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: aiNotes.trim(),
          listingType,
          category,
          condition,
        }),
      });
      const data = (await res.json()) as {
        draft?: AiDraftPreview;
        error?: string;
      };
      if (!res.ok || !data.draft) {
        throw new Error(data.error || "AI assistant is unavailable right now.");
      }
      setAiDraft(data.draft);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to generate AI draft."
      );
    } finally {
      setAiBusy(false);
    }
  }

  function applyAiDraft() {
    if (!aiDraft) return;
    setTitle(aiDraft.title);
    setDescription(aiDraft.description);
    setListingType(aiDraft.listingType);
    setCategory(aiDraft.category);
    setCondition(aiDraft.condition);
    setPriceInr(
      aiDraft.listingType === "free" ? "0" : String(aiDraft.suggestedPriceInr)
    );
    setDepositInr(
      aiDraft.listingType === "rent" ? String(aiDraft.suggestedDepositInr) : "0"
    );
    setTagsText(aiDraft.tags.join(", "));
    setAiDraft(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const tags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);

      const payload = {
        title,
        description,
        listingType,
        category,
        condition,
        priceInr: listingType === "free" ? 0 : Number(priceInr),
        depositInr: listingType === "rent" ? Number(depositInr || 0) : 0,
        rentalPeriod: listingType === "rent" ? rentalPeriod : null,
        campus,
        hostelBlock,
        pickupSpot,
        imageUrl,
        tags,
      };

      const url =
        mode === "edit" && initialListing
          ? `/api/listings/${initialListing.id}`
          : "/api/listings";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        listing?: ListingDTO;
        error?: string;
      };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || "Could not save listing.");
      }

      router.push(`/listings/${data.listing.id}`);
      router.refresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to save listing."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container" style={{ paddingBlock: "2rem 3rem", maxWidth: "820px" }}>
      <h1 style={{ fontSize: "clamp(1.7rem, 3vw, 2.3rem)", marginBlockEnd: "0.4rem" }}>
        {mode === "edit" ? "Edit Listing" : "Post an Item to HostelMarket"}
      </h1>
      <p style={{ color: "var(--ink-muted)", marginBlockEnd: "1.5rem" }}>
        Buy, sell, rent, or give away essentials inside your campus. Your email and
        private contact info stay hidden until you accept a buyer request.
      </p>

      {/* AI Listing Assistant */}
      <section
        className="panel"
        aria-labelledby="ai-assistant-heading"
        style={{ marginBlockEnd: "1.5rem", background: "var(--ai-bg)", borderColor: "var(--ai-border)" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.5rem",
            marginBlockEnd: "0.6rem",
          }}
        >
          <span className="pill pill-ai">
            <Sparkles size={14} aria-hidden="true" />
            AI Listing Draft Assistant
          </span>
          <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
            Suggestions require your approval before publishing
          </span>
        </div>

        <h2 id="ai-assistant-heading" style={{ fontSize: "1.15rem", marginBlockEnd: "0.45rem" }}>
          Jot down rough notes and let AI structure your listing
        </h2>
        <div className="field" style={{ marginBlockEnd: "0.75rem" }}>
          <label htmlFor="ai-notes">Quick item notes</label>
          <textarea
            id="ai-notes"
            value={aiNotes}
            onChange={(e) => setAiNotes(e.target.value)}
            placeholder="e.g. Casio fx-991ex scientific calculator used 2 sems, clean keys, selling for 600 near Hostel B"
            style={{ minBlockSize: "76px" }}
          />
        </div>

        <button
          type="button"
          className="btn btn-teal btn-sm"
          disabled={aiBusy}
          onClick={() => void handleGenerateDraft()}
        >
          <Sparkles size={15} aria-hidden="true" />
          {aiBusy ? "Drafting suggestion..." : "Generate AI Draft"}
        </button>

        {aiError ? (
          <div className="alert alert-warn" role="status" style={{ marginBlockStart: "0.85rem", marginBlockEnd: 0 }}>
            {aiError}
          </div>
        ) : null}

        {aiDraft ? (
          <div
            className="alert alert-ai"
            role="region"
            aria-label="AI draft preview"
            style={{ marginBlockStart: "1rem", marginBlockEnd: 0 }}
          >
            <div style={{ fontWeight: 700, marginBlockEnd: "0.35rem" }}>
              {aiDraft.disclaimer} ({aiDraft.model})
            </div>
            <p style={{ margin: "0.25rem 0" }}>
              <strong>Title:</strong> {aiDraft.title}
            </p>
            <p style={{ margin: "0.25rem 0" }}>
              <strong>Description:</strong> {aiDraft.description}
            </p>
            <p style={{ margin: "0.25rem 0", fontSize: "0.88rem" }}>
              <strong>Suggested:</strong> {LISTING_TYPE_LABELS[aiDraft.listingType]} ·{" "}
              {CATEGORY_LABELS[aiDraft.category]} · {CONDITION_LABELS[aiDraft.condition]} ·{" "}
              ₹{aiDraft.suggestedPriceInr}
              {aiDraft.listingType === "rent"
                ? ` (Deposit ₹${aiDraft.suggestedDepositInr})`
                : ""}
            </p>
            <div style={{ display: "flex", gap: "0.5rem", marginBlockStart: "0.75rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={applyAiDraft}
              >
                <Check size={15} aria-hidden="true" />
                Apply Suggestion to Form
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAiDraft(null)}
              >
                <X size={15} aria-hidden="true" />
                Discard
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <form className="panel" onSubmit={handleSubmit}>
        {submitError ? (
          <div className="alert alert-error" role="alert">
            {submitError}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="listing-title">
            Item title <span aria-hidden="true">*</span>
          </label>
          <input
            id="listing-title"
            name="title"
            type="text"
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Casio fx-991EX Scientific Calculator"
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
          }}
        >
          <div className="field">
            <label htmlFor="listing-type">Listing type</label>
            <select
              id="listing-type"
              name="listingType"
              value={listingType}
              onChange={(e) => {
                const next = e.target.value as ListingType;
                setListingType(next);
                if (next === "free") setPriceInr("0");
              }}
            >
              {LISTING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {LISTING_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="listing-category">Category</label>
            <select
              id="listing-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ListingCategory)}
            >
              {LISTING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="listing-condition">Condition</label>
            <select
              id="listing-condition"
              name="condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
            >
              {LISTING_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
          }}
        >
          <div className="field">
            <label htmlFor="listing-price">
              {listingType === "rent" ? "Rent price (₹)" : "Price (₹)"}
            </label>
            <input
              id="listing-price"
              name="priceInr"
              type="number"
              inputMode="numeric"
              min={listingType === "free" ? 0 : 1}
              max={500000}
              required
              disabled={listingType === "free"}
              value={listingType === "free" ? "0" : priceInr}
              onChange={(e) => setPriceInr(e.target.value)}
            />
            {listingType === "free" ? (
              <span className="hint">Give Away items are always free (₹0).</span>
            ) : null}
          </div>

          {listingType === "rent" ? (
            <>
              <div className="field">
                <label htmlFor="listing-period">Rental period</label>
                <select
                  id="listing-period"
                  name="rentalPeriod"
                  value={rentalPeriod}
                  onChange={(e) => setRentalPeriod(e.target.value as RentalPeriod)}
                >
                  {RENTAL_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {RENTAL_PERIOD_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="listing-deposit">Refundable deposit (₹)</label>
                <input
                  id="listing-deposit"
                  name="depositInr"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={500000}
                  value={depositInr}
                  onChange={(e) => setDepositInr(e.target.value)}
                />
              </div>
            </>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="listing-description">
            Description <span aria-hidden="true">*</span>
          </label>
          <textarea
            id="listing-description"
            name="description"
            required
            minLength={10}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share age, working condition, included accessories, and preferred pickup times."
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
          }}
        >
          <div className="field">
            <label htmlFor="listing-campus">Campus</label>
            <select
              id="listing-campus"
              name="campus"
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
            >
              {CAMPUSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="listing-hostel">Hostel block</label>
            <select
              id="listing-hostel"
              name="hostelBlock"
              value={hostelBlock}
              onChange={(e) => setHostelBlock(e.target.value)}
            >
              {HOSTEL_BLOCKS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="listing-pickup">Public pickup spot</label>
            <input
              id="listing-pickup"
              name="pickupSpot"
              type="text"
              maxLength={120}
              value={pickupSpot}
              onChange={(e) => setPickupSpot(e.target.value)}
              placeholder="e.g. Hostel B Mess Porch"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="listing-tags">Tags (comma-separated)</label>
          <input
            id="listing-tags"
            name="tags"
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="e.g. study, lamp, usb-c"
          />
        </div>

        <div className="field">
          <label htmlFor="listing-image-file">Item photo</label>
          <div className="upload-row">
            <img
              src={imageUrl}
              alt="Listing preview"
              style={{
                width: "160px",
                height: "120px",
                objectFit: "cover",
                borderRadius: "10px",
                border: "1px solid var(--border)",
                background: "var(--bg-subtle)",
              }}
            />
            <div>
              <label
                htmlFor="listing-image-file"
                className="btn btn-secondary btn-sm"
                style={{ display: "inline-flex", marginBlockEnd: "0.5rem" }}
              >
                <Upload size={15} aria-hidden="true" />
                {uploading ? "Uploading..." : "Upload Photo (JPEG, PNG, WebP)"}
              </label>
              <input
                id="listing-image-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="visually-hidden"
                onChange={handleFileChange}
              />
              <div className="hint">Max 5 MB. Stored on Vercel Blob in production.</div>

              {uploadError ? (
                <div className="error-text" role="status" style={{ marginTop: "0.35rem" }}>
                  {uploadError}
                </div>
              ) : null}

              <div
                style={{
                  display: "flex",
                  gap: "0.35rem",
                  flexWrap: "wrap",
                  marginBlockStart: "0.6rem",
                }}
              >
                <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)", alignSelf: "center" }}>
                  Or choose a sample photo:
                </span>
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{
                      minBlockSize: "30px",
                      padding: "0.2rem 0.55rem",
                      fontSize: "0.76rem",
                      border:
                        imageUrl === preset.url
                          ? "1.5px solid var(--accent)"
                          : "1px solid var(--border)",
                    }}
                    onClick={() => setImageUrl(preset.url)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", marginBlockStart: "1.25rem" }}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || uploading}
          >
            {submitting
              ? "Saving..."
              : mode === "edit"
                ? "Save Changes"
                : "Publish Listing"}
          </button>
          <Link
            href={mode === "edit" && initialListing ? `/listings/${initialListing.id}` : "/"}
            className="btn btn-secondary"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
