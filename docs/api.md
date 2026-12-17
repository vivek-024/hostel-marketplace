# HostelMarket API Reference

All endpoints are served from the same Next.js origin under `/api/*`.
Mutating endpoints (`POST`, `PATCH`, `DELETE`) verify same-origin headers when `Origin` is present, and authenticated endpoints validate the `hm_session` `HttpOnly` cookie against the PostgreSQL `sessions` table.

---

## Health

### `GET /api/health`
Returns database connectivity and feature configuration flags without exposing secrets.

**Response `200`**
```json
{
  "ok": true,
  "database": "connected",
  "aiConfigured": true,
  "aiModel": "gemini-3.8-flash",
  "storageConfigured": true,
  "timestamp": "2026-12-17T05:20:00.000Z"
}
```

---

## Authentication & Profile

### `POST /api/auth/register`
Creates a new student account, hashes the password with `scrypt` + random 16-byte salt, and sets the `hm_session` cookie.

**Body**: `{ name, email, password (min 8), campus, hostelBlock, roomLabel?, contactHandle? }`  
**Responses**: `201 { user }`, `400 { error }`, `409 { error }` (duplicate email)

### `POST /api/auth/login`
Verifies email & password and sets `hm_session`.

**Body**: `{ email, password }`  
**Responses**: `200 { user }`, `401 { error }`

### `POST /api/auth/logout`
Revokes the active session token in PostgreSQL and clears `hm_session`.

### `GET /api/auth/me`
Returns `{ user }` for the active session, or `{ user: null }` when unauthenticated.

### `PATCH /api/auth/me` *(Auth required)*
Updates the authenticated user's `name`, `campus`, `hostelBlock`, `roomLabel`, and `contactHandle`.

---

## Listings

### `GET /api/listings` *(Public; enhanced when authenticated)*
Lists campus items with optional query parameters:
- `q` — keyword match across title, description, tags, campus, hostel block
- `type` — `sell | rent | free | all`
- `category` — `electronics | books | furniture | appliances | cycles | essentials | sports | other | all`
- `campus`, `hostelBlock`
- `status` — `available | reserved | completed | all` (defaults to hiding `completed`)
- `maxPrice` — integer INR ceiling
- `sort` — `newest | price_asc | price_desc`
- `mine=true` *(Auth required)* — listings owned by the signed-in user
- `favorites=true` *(Auth required)* — listings favorited by the signed-in user

> **Privacy**: Public listing responses include `seller: { id, name, campus, hostelBlock }` only. Seller `email`, `roomLabel`, and `contactHandle` are never exposed here.

### `POST /api/listings` *(Auth required)*
Creates a listing owned by the authenticated session user (`owner_id` is always derived server-side).

**Body**:
```json
{
  "title": "Casio fx-991EX Scientific Calculator",
  "description": "Used two semesters, works great.",
  "listingType": "sell",
  "category": "electronics",
  "condition": "like_new",
  "priceInr": 650,
  "depositInr": 0,
  "rentalPeriod": null,
  "campus": "Engineering Quad",
  "hostelBlock": "Hostel B (Banyan)",
  "pickupSpot": "Hostel B Mess Porch",
  "imageUrl": "https://...public.blob.vercel-storage.com/...",
  "tags": ["calculator", "casio"]
}
```
**Responses**: `201 { listing }`, `400 { error }`, `401 { error }`

### `GET /api/listings/:id` *(Public)*
Returns `{ listing, viewerRequest }`. `viewerRequest` is populated only if the signed-in buyer has a request for this listing.

### `PATCH /api/listings/:id` *(Owner only)*
Updates listing details or `status` (`available | reserved | completed`). Returns `403` for non-owners.

### `DELETE /api/listings/:id` *(Owner only)*
Deletes a listing owned by the signed-in user. Returns `403` for non-owners.

---

## Favorites

### `GET /api/favorites` *(Auth required)*
Returns `{ listings }` saved by the authenticated user.

### `POST /api/favorites/:listingId` *(Auth required)*
Adds listing to user's favorites. Returns `{ favorited: true, favoriteCount }`.

### `DELETE /api/favorites/:listingId` *(Auth required)*
Removes listing from user's favorites. Returns `{ favorited: false, favoriteCount }`.

---

## Buyer Requests & Privacy Controls

### `GET /api/requests?scope=sent|received|all` *(Auth required)*
Returns buyer requests sent by or received by the authenticated user.
- `sellerContact` is `null` unless `status === "accepted"` and `shareContact === true`.
- `buyerContact` is `null` unless the viewer is the seller and `status === "accepted"`.

### `POST /api/requests` *(Auth required)*
Creates a buyer request (`pending`) for an `available` listing.
- Rejects self-requests (`400`)
- Rejects requests on non-available listings (`409`)
- Rejects duplicate active (`pending` or `accepted`) requests (`409`)

### `PATCH /api/requests/:id` *(Auth required)*
- `action: "accept" | "decline"` *(Listing owner only)* — updates `status`, optional `sellerNote`, `shareContact`, and optionally sets listing status to `reserved`.
- `action: "withdraw"` *(Requesting buyer only)* — marks request `withdrawn` and reopens the listing to `available` if it was reserved solely by this request.

---

## Image Uploads

### `POST /api/uploads` *(Auth required)*
Accepts `multipart/form-data` with field `file`. Validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), magic-byte header, and 5 MB max size, then uploads to Vercel Blob (`BLOB_READ_WRITE_TOKEN`). Returns `{ url, storage }`. Returns `503` in production if `BLOB_READ_WRITE_TOKEN` is missing.

---

## AI Assistance (Server-Side Gemini)

### `POST /api/ai/draft-listing` *(Auth required)*
Generates a structured listing draft suggestion (`title`, `description`, `listingType`, `category`, `condition`, `suggestedPriceInr`, `suggestedDepositInr`, `tags`, `aiGenerated: true`, `disclaimer`) from short user notes. Suggestions are never auto-published. Returns `503` (`AI_MISSING_KEY`) or `502` (`AI_PROVIDER_ERROR`) gracefully if unconfigured or unavailable.

### `POST /api/ai/search` *(Public)*
Interprets natural-language search queries (e.g., `"kettle or lamp under 500"`) and returns matched available listings with explanations. If `GEMINI_API_KEY` is missing or the provider fails, gracefully falls back to deterministic keyword/budget matching (`aiUsed: false`, clear `notice`).

---

## Admin Moderation (`role === "admin"`)

Users whose DB `role` is `"admin"` or whose email appears in the server-side `ADMIN_EMAILS` environment variable receive administrator privileges.

### `GET /api/admin/overview` *(Admin only)*
Returns `{ stats, users, listings }` across the marketplace (excluding password hashes). Returns `403` for non-admin accounts.

### `PATCH /api/admin/listings/:id` & `DELETE /api/admin/listings/:id` *(Admin only)*
Allows administrators to update any listing's `status` or delete inappropriate/expired listings.

### `PATCH /api/admin/users/:id` *(Admin only)*
Updates a user's `role` (`"student" | "admin"`). Prevents self-demotion.
