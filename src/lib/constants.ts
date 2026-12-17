export const LISTING_TYPES = ["sell", "rent", "free"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sell: "For Sale",
  rent: "For Rent",
  free: "Give Away",
};

export const LISTING_CATEGORIES = [
  "electronics",
  "books",
  "furniture",
  "appliances",
  "cycles",
  "essentials",
  "sports",
  "other",
] as const;
export type ListingCategory = (typeof LISTING_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ListingCategory, string> = {
  electronics: "Electronics",
  books: "Books & Notes",
  furniture: "Desk & Room",
  appliances: "Appliances",
  cycles: "Cycles & Mobility",
  essentials: "Hostel Essentials",
  sports: "Sports & Fitness",
  other: "Other",
};

export const LISTING_CONDITIONS = ["new", "like_new", "good", "fair"] as const;
export type ListingCondition = (typeof LISTING_CONDITIONS)[number];

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  new: "Brand New",
  like_new: "Like New",
  good: "Good",
  fair: "Well Used",
};

export const RENTAL_PERIODS = ["day", "week", "month", "semester"] as const;
export type RentalPeriod = (typeof RENTAL_PERIODS)[number];

export const RENTAL_PERIOD_LABELS: Record<RentalPeriod, string> = {
  day: "per day",
  week: "per week",
  month: "per month",
  semester: "per semester",
};

export const LISTING_STATUSES = ["available", "reserved", "completed"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const STATUS_LABELS: Record<ListingStatus, string> = {
  available: "Available",
  reserved: "Reserved",
  completed: "Completed",
};

export const REQUEST_STATUSES = ["pending", "accepted", "declined", "withdrawn"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const CAMPUSES = [
  "North Campus",
  "South Campus",
  "Engineering Quad",
  "East Residences",
] as const;

export const HOSTEL_BLOCKS = [
  "Hostel A (Cedar)",
  "Hostel B (Banyan)",
  "Hostel C (Maple)",
  "Hostel D (Oak)",
  "Hostel E (Pine)",
  "Grad Studios",
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const SESSION_COOKIE_NAME = "hm_session";
export const SESSION_TTL_DAYS = 14;
