# HostelMarket — Hostel & Student Marketplace

A full-stack Next.js (App Router, TypeScript) campus marketplace built for Vercel. Students can browse openly without an account, buy, sell, rent (with refundable deposits), or give away dorm essentials, manage favorites and buyer pickup requests with privacy-by-default contact controls, upload validated images to Vercel Blob, and use server-side Google Gemini AI assistance for drafting listings and natural-language search.

## Architecture Overview

- **Frontend & Backend**: Next.js 16 App Router (`src/app/`) with same-origin Route Handlers (`/api/*`) and React 19 UI.
- **Database**: Hosted PostgreSQL (`pg`) with versioned SQL migrations in [`db/migrations/`](db/migrations/001_initial_schema.sql) (tested against Neon / Supabase / PostgreSQL). In non-production `test` or explicit `LOCAL_DB_DRIVER=pglite` mode, PGlite provides zero-config local PostgreSQL compatibility; production strictly requires `DATABASE_URL`.
- **Image Storage**: Hosted Vercel Blob (`@vercel/blob`) via [`POST /api/uploads`](src/app/api/uploads/route.ts) with MIME + magic-byte validation and a 5 MB limit. Ephemeral local disk storage is strictly disabled in production.
- **Authentication & Privacy**: `scrypt` per-user salted password hashing, HMAC-hashed opaque session tokens stored in PostgreSQL `sessions` with `HttpOnly`, `SameSite=Lax` cookies, same-origin checks, and private seller contact details (email, room label, contact handle) withheld until a seller explicitly accepts a buyer request.
- **Server-Side AI**: `@google/genai` (`gemini-3.8-flash` default via `GEMINI_MODEL`) called strictly on the server for listing draft suggestions (labeled AI-generated and never auto-published) and natural-language search (with deterministic keyword fallback if `GEMINI_API_KEY` is missing or unavailable).

---

## Local Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

| Variable | Required in Production | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | **Yes** | Hosted PostgreSQL connection string (Neon, Supabase, or Vercel Postgres) |
| `SESSION_SECRET` | **Yes** | 32-byte hex secret for HMAC session hashing (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `BLOB_READ_WRITE_TOKEN` | **Yes** | Vercel Blob token for persistent uploaded listing images |
| `GEMINI_API_KEY` | Recommended | Google AI Studio API key (server-side only; never prefix with `NEXT_PUBLIC_`) |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.8-flash` |
| `LOCAL_DB_DRIVER` | Local dev only | Set to `pglite` to run locally without an external PostgreSQL server (ignored in production) |

### 3. Run Database Migrations & Optional Demo Seed

```bash
npm run db:migrate
npm run db:seed
```

> `db:seed` inserts fictional `@campus.example.edu` demo listings and accounts only if the `users` table is empty. Never seed demo passwords in production unless intended for staging.

### 4. Start Local Development Server

```bash
npm run dev
```

Visit `http://localhost:3000`.

### 5. Run Verification Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

---

## API Documentation

Full endpoint specs, request/response payloads, status codes, and privacy rules are documented in [`docs/api.md`](docs/api.md) and [`docs/api.http`](docs/api.http).

---

## Vercel Deployment Steps

1. **Provision Hosted PostgreSQL**
   - Create a database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) (or attach Postgres via the Vercel Marketplace).
   - Copy the pooled PostgreSQL connection string (`DATABASE_URL` with `?sslmode=require`).

2. **Provision Hosted Image Storage (Vercel Blob)**
   - In your Vercel Project → **Storage** → **Create Database** → **Blob**, create a public Blob store and link it to the project (this sets `BLOB_READ_WRITE_TOKEN`).

3. **Configure Environment Variables in Vercel**
   Add the following in **Project Settings → Environment Variables** (for Production & Preview):
   - `DATABASE_URL`
   - `SESSION_SECRET`
   - `BLOB_READ_WRITE_TOKEN`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL=gemini-3.8-flash`

4. **Run Migrations Against Production Database**
   ```bash
   DATABASE_URL="postgresql://..." npm run db:migrate
   ```
   *(Migrations also run idempotently on first cold start if `schema_migrations` is empty, though running `npm run db:migrate` explicitly during deployment is recommended.)*

5. **Deploy to Vercel**
   ```bash
   npx vercel login
   npx vercel link
   npx vercel --prod
   ```
   Or connect the GitHub repository (`vivek-024/hostel-marketplace`) directly in the Vercel Dashboard for automatic deployments on every push to `main`.

6. **Verify Live Deployment**
   - Check `GET https://<your-domain>/api/health` → confirm `"ok": true`, `"database": "connected"`, `"storageConfigured": true`, and `"aiConfigured": true`.
   - Test guest browsing, registration, image upload, creating a listing, favoriting, and sending/accepting a buyer request.
