import { z } from "zod";
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  LISTING_STATUSES,
  LISTING_TYPES,
  RENTAL_PERIODS,
} from "./constants";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid student or personal email address.")
    .max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
  campus: z.string().trim().min(2, "Please select or enter your campus.").max(80),
  hostelBlock: z
    .string()
    .trim()
    .min(2, "Please select or enter your hostel block.")
    .max(80),
  roomLabel: z.string().trim().max(40).optional().default(""),
  contactHandle: z.string().trim().max(80).optional().default(""),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  campus: z.string().trim().min(2).max(80),
  hostelBlock: z.string().trim().min(2).max(80),
  roomLabel: z.string().trim().max(40).optional().default(""),
  contactHandle: z.string().trim().max(80).optional().default(""),
});

function isAllowedImageUrl(url: string): boolean {
  if (url.startsWith("/images/") || url.startsWith("/api/uploads/")) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const createListingSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters.")
      .max(100, "Title must be 100 characters or fewer."),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(2000, "Description must be 2000 characters or fewer."),
    listingType: z.enum(LISTING_TYPES),
    category: z.enum(LISTING_CATEGORIES),
    condition: z.enum(LISTING_CONDITIONS),
    priceInr: z.coerce
      .number()
      .int("Price must be a whole number.")
      .min(0, "Price cannot be negative.")
      .max(500000, "Price seems too high for a hostel listing."),
    depositInr: z.coerce
      .number()
      .int("Deposit must be a whole number.")
      .min(0, "Deposit cannot be negative.")
      .max(500000)
      .optional()
      .default(0),
    rentalPeriod: z.enum(RENTAL_PERIODS).nullable().optional().default(null),
    campus: z.string().trim().min(2, "Campus is required.").max(80),
    hostelBlock: z.string().trim().min(2, "Hostel block is required.").max(80),
    pickupSpot: z.string().trim().max(120).optional().default(""),
    imageUrl: z
      .string()
      .trim()
      .min(1, "Please upload or select an item image.")
      .refine(isAllowedImageUrl, "Invalid image URL."),
    tags: z.array(z.string().trim().min(1).max(30)).max(8).optional().default([]),
  })
  .superRefine((val, ctx) => {
    if (val.listingType === "free" && val.priceInr !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["priceInr"],
        message: "Give Away listings must have price ₹0.",
      });
    }
    if (val.listingType !== "free" && val.priceInr <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["priceInr"],
        message: "Sale and rental listings require a price greater than ₹0.",
      });
    }
    if (val.listingType === "rent" && !val.rentalPeriod) {
      ctx.addIssue({
        code: "custom",
        path: ["rentalPeriod"],
        message: "Please choose a rental period (day, week, month, or semester).",
      });
    }
  });

export const updateListingSchema = z.object({
  title: z.string().trim().min(3).max(100).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  listingType: z.enum(LISTING_TYPES).optional(),
  category: z.enum(LISTING_CATEGORIES).optional(),
  condition: z.enum(LISTING_CONDITIONS).optional(),
  priceInr: z.coerce.number().int().min(0).max(500000).optional(),
  depositInr: z.coerce.number().int().min(0).max(500000).optional(),
  rentalPeriod: z.enum(RENTAL_PERIODS).nullable().optional(),
  campus: z.string().trim().min(2).max(80).optional(),
  hostelBlock: z.string().trim().min(2).max(80).optional(),
  pickupSpot: z.string().trim().max(120).optional(),
  status: z.enum(LISTING_STATUSES).optional(),
  imageUrl: z
    .string()
    .trim()
    .min(1)
    .refine(isAllowedImageUrl, "Invalid image URL.")
    .optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(8).optional(),
});

export const createRequestSchema = z.object({
  listingId: z.string().uuid("Invalid listing ID."),
  message: z
    .string()
    .trim()
    .min(5, "Write a short message (at least 5 characters) for the seller.")
    .max(600, "Message must be 600 characters or fewer."),
  offerPriceInr: z.coerce
    .number()
    .int()
    .min(0)
    .max(500000)
    .nullable()
    .optional()
    .default(null),
  rentalDuration: z.string().trim().max(60).optional().default(""),
});

export const updateRequestSchema = z.object({
  action: z.enum(["accept", "decline", "withdraw"]),
  sellerNote: z.string().trim().max(400).optional().default(""),
  shareContact: z.boolean().optional().default(true),
  reserveListing: z.boolean().optional().default(true),
});

export const aiDraftSchema = z.object({
  notes: z
    .string()
    .trim()
    .min(5, "Describe your item in a few words so AI can draft a listing.")
    .max(500),
  listingType: z.enum(LISTING_TYPES).optional(),
  category: z.enum(LISTING_CATEGORIES).optional(),
  condition: z.enum(LISTING_CONDITIONS).optional(),
});

export const aiSearchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, "Enter a search query (at least 2 characters).")
    .max(240),
});

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "Invalid request data.";
  return first.message;
}
