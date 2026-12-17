import { GoogleGenAI, Type } from "@google/genai";
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_TYPES,
  type ListingCategory,
  type ListingCondition,
  type ListingType,
} from "./constants";
import type { ListingDTO } from "./marketplace";

export interface AiDraftResult {
  title: string;
  description: string;
  listingType: ListingType;
  category: ListingCategory;
  condition: ListingCondition;
  suggestedPriceInr: number;
  suggestedDepositInr: number;
  tags: string[];
  aiGenerated: true;
  model: string;
  disclaimer: string;
}

export interface AiSearchMatch {
  listingId: string;
  reason: string;
}

export interface AiSearchResult {
  interpretedIntent: string;
  extractedFilters: {
    listingType: ListingType | "all";
    category: ListingCategory | "all";
    maxPriceInr: number | null;
    keywords: string[];
  };
  matches: AiSearchMatch[];
  aiUsed: boolean;
  aiStatus: "ok" | "missing_key" | "provider_error";
  notice: string;
  model: string | null;
}

export class AiServiceError extends Error {
  readonly code: "AI_MISSING_KEY" | "AI_PROVIDER_ERROR";
  readonly status: number;

  constructor(
    message: string,
    code: "AI_MISSING_KEY" | "AI_PROVIDER_ERROR",
    status: number
  ) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
    this.status = status;
  }
}

export function getGeminiConfig(): { apiKey: string | null; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || null;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  return { apiKey, model };
}

export async function generateListingDraft(input: {
  notes: string;
  listingType?: ListingType;
  category?: ListingCategory;
  condition?: ListingCondition;
}): Promise<AiDraftResult> {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    throw new AiServiceError(
      "AI listing assistant is not configured (missing server GEMINI_API_KEY). You can still fill in the form manually.",
      "AI_MISSING_KEY",
      503
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "You help college hostel students draft clean, honest marketplace listings.",
      "Generate a concise title, clear 2-3 sentence description, realistic INR student price, and tags based only on the seller's notes.",
      "Never invent brand names or warranties not mentioned in the notes. If listingType is 'free', price must be 0 and deposit 0.",
      `Allowed listingType: ${LISTING_TYPES.join(", ")}.`,
      `Allowed category: ${LISTING_CATEGORIES.join(", ")}.`,
      `Allowed condition: ${LISTING_CONDITIONS.join(", ")}.`,
      input.listingType ? `Seller selected listingType: ${input.listingType}.` : "",
      input.category ? `Seller selected category: ${input.category}.` : "",
      input.condition ? `Seller selected condition: ${input.condition}.` : "",
      `Seller notes: ${input.notes}`,
    ]
      .filter(Boolean)
      .join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.3,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            listingType: { type: Type.STRING, enum: [...LISTING_TYPES] },
            category: { type: Type.STRING, enum: [...LISTING_CATEGORIES] },
            condition: { type: Type.STRING, enum: [...LISTING_CONDITIONS] },
            suggestedPriceInr: { type: Type.INTEGER },
            suggestedDepositInr: { type: Type.INTEGER },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "title",
            "description",
            "listingType",
            "category",
            "condition",
            "suggestedPriceInr",
            "suggestedDepositInr",
            "tags",
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Empty response from Gemini model.");
    }

    const parsed = JSON.parse(rawText) as Omit<
      AiDraftResult,
      "aiGenerated" | "model" | "disclaimer"
    >;

    const resolvedType = input.listingType ?? parsed.listingType;
    const price =
      resolvedType === "free" ? 0 : Math.max(0, Math.round(parsed.suggestedPriceInr));
    const deposit =
      resolvedType === "rent"
        ? Math.max(0, Math.round(parsed.suggestedDepositInr))
        : 0;

    return {
      title: String(parsed.title).slice(0, 100),
      description: String(parsed.description).slice(0, 1200),
      listingType: LISTING_TYPES.includes(resolvedType) ? resolvedType : "sell",
      category:
        input.category ??
        (LISTING_CATEGORIES.includes(parsed.category)
          ? parsed.category
          : "other"),
      condition:
        input.condition ??
        (LISTING_CONDITIONS.includes(parsed.condition)
          ? parsed.condition
          : "good"),
      suggestedPriceInr: price,
      suggestedDepositInr: deposit,
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map((t) => String(t).toLowerCase().slice(0, 24)).slice(0, 6)
        : [],
      aiGenerated: true,
      model,
      disclaimer: "AI-generated suggestion — review and edit before publishing.",
    };
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    console.error("Gemini draft error:", err);
    throw new AiServiceError(
      "AI drafting provider is temporarily unavailable. Please try again or fill in the listing manually.",
      "AI_PROVIDER_ERROR",
      502
    );
  }
}

export function deterministicSearchFallback(
  query: string,
  listings: ListingDTO[],
  aiStatus: "missing_key" | "provider_error"
): AiSearchResult {
  const lower = query.toLowerCase();
  const maxMatch = lower.match(/(?:under|below|max|<=|₹|rs\.?)\s*(\d{2,6})/);
  const maxPriceInr = maxMatch ? Number(maxMatch[1]) : null;

  let listingType: ListingType | "all" = "all";
  if (/\b(rent|rental|borrow|semester)\b/.test(lower)) listingType = "rent";
  else if (/\b(free|giveaway|give away|donate)\b/.test(lower))
    listingType = "free";
  else if (/\b(buy|sell|purchase)\b/.test(lower)) listingType = "sell";

  const stopWords = new Set([
    "need",
    "want",
    "looking",
    "for",
    "under",
    "below",
    "near",
    "hostel",
    "campus",
    "cheap",
    "good",
    "with",
    "and",
    "or",
    "the",
    "a",
    "an",
    "in",
    "to",
    "buy",
    "rent",
    "free",
  ]);
  const tokens = lower
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));

  const scored = listings
    .filter((item) => item.status === "available")
    .map((item) => {
      let score = 0;
      const hay = `${item.title} ${item.description} ${item.category} ${item.hostelBlock} ${item.campus} ${item.tags.join(" ")}`.toLowerCase();
      for (const tok of tokens) {
        if (item.title.toLowerCase().includes(tok)) score += 3;
        else if (hay.includes(tok)) score += 1;
      }
      if (listingType !== "all" && item.listingType === listingType) score += 2;
      if (maxPriceInr !== null && item.priceInr > maxPriceInr) score -= 5;
      return { item, score };
    })
    .filter((entry) => entry.score > 0 || (tokens.length === 0 && maxPriceInr !== null && entry.item.priceInr <= maxPriceInr))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return {
    interpretedIntent: `Keyword & budget match for "${query}"`,
    extractedFilters: {
      listingType,
      category: "all",
      maxPriceInr,
      keywords: tokens.slice(0, 6),
    },
    matches: scored.map(({ item }) => ({
      listingId: item.id,
      reason: `Matches ${item.category} (${item.listingType === "free" ? "Give Away" : `₹${item.priceInr}`}) in ${item.hostelBlock}`,
    })),
    aiUsed: false,
    aiStatus,
    notice:
      aiStatus === "missing_key"
        ? "AI search is not configured (missing GEMINI_API_KEY). Showing smart keyword matches instead."
        : "AI search provider is temporarily unavailable. Showing smart keyword matches instead.",
    model: null,
  };
}

export async function runNaturalLanguageSearch(
  query: string,
  listings: ListingDTO[]
): Promise<AiSearchResult> {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    return deterministicSearchFallback(query, listings, "missing_key");
  }

  const available = listings.filter((l) => l.status === "available").slice(0, 50);
  const catalogSummary = available.map((l) => ({
    id: l.id,
    title: l.title,
    type: l.listingType,
    category: l.category,
    priceInr: l.priceInr,
    campus: l.campus,
    hostelBlock: l.hostelBlock,
    tags: l.tags,
  }));

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "You are a helpful campus hostel marketplace search assistant.",
      "Interpret the student's natural-language search query, extract structured filters, and select up to 8 best matching available listing IDs from the catalog JSON.",
      "Only return listing IDs that actually appear in the provided catalog.",
      `Student query: ${query}`,
      `Catalog JSON: ${JSON.stringify(catalogSummary)}`,
    ].join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            interpretedIntent: { type: Type.STRING },
            listingType: { type: Type.STRING, enum: ["all", ...LISTING_TYPES] },
            category: { type: Type.STRING, enum: ["all", ...LISTING_CATEGORIES] },
            maxPriceInr: { type: Type.INTEGER, nullable: true },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  listingId: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ["listingId", "reason"],
              },
            },
          },
          required: [
            "interpretedIntent",
            "listingType",
            "category",
            "keywords",
            "matches",
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Empty response from Gemini search.");
    }

    const parsed = JSON.parse(rawText) as {
      interpretedIntent: string;
      listingType: ListingType | "all";
      category: ListingCategory | "all";
      maxPriceInr?: number | null;
      keywords: string[];
      matches: AiSearchMatch[];
    };

    const validIds = new Set(available.map((l) => l.id));
    const filteredMatches = (parsed.matches || [])
      .filter((m) => validIds.has(m.listingId))
      .slice(0, 8);

    return {
      interpretedIntent: parsed.interpretedIntent || query,
      extractedFilters: {
        listingType: parsed.listingType || "all",
        category: parsed.category || "all",
        maxPriceInr:
          typeof parsed.maxPriceInr === "number" ? parsed.maxPriceInr : null,
        keywords: Array.isArray(parsed.keywords)
          ? parsed.keywords.slice(0, 6)
          : [],
      },
      matches: filteredMatches,
      aiUsed: true,
      aiStatus: "ok",
      notice: `AI-assisted search results (${model}) — verify item details before requesting.`,
      model,
    };
  } catch (err) {
    console.error("Gemini search error:", err);
    return deterministicSearchFallback(query, listings, "provider_error");
  }
}
