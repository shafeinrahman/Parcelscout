# ParcelScout — Oral Exam & Engineering Guide

Internal web GIS application for land acquisition teams to search, filter, inspect, and collaborate on candidate land parcels. Built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **MapLibre GL JS**, and **PostgreSQL + PostGIS** (deployable via **Docker** or **Vercel + Neon**).

---

## 1. Tech Stack & Architecture Overview

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend / UI** | React 18, Next.js 14 App Router, Tailwind CSS, MapLibre GL JS | Workspace UI, theme system, parcel directory/map, spatial draw modal, detail drawer |
| **Backend / API** | Next.js Route Handlers (`runtime = "nodejs"`), Edge Middleware | Auth, spatial/attribute filtering, parcel status updates, notes & attachments |
| **Auth & Security** | `jose` (HS256 JWT), `bcryptjs` (cost 12) | Edge-compatible session cookies (`httpOnly`, `sameSite=lax`) + attachment share tokens |
| **Database** | PostgreSQL 16 + PostGIS 3.4 (or Neon Serverless Postgres + PostGIS) | `MultiPolygon` geometries (`SRID 4326`), `GIST` spatial indexes, `BYTEA` attachment storage |
| **DB Client** | `pg` (`Pool` singleton on `globalThis`) | Serverless-tuned connection pooling & SSL auto-detection |

### Request Lifecycle
1. **Browser Request** hits Next.js.
2. **[src/middleware.ts](src/middleware.ts)** runs on the **Edge Runtime**, reads the `parcelscout_session` cookie, verifies the HS256 JWT using `jose`, and redirects unauthenticated page requests to `/login` (or returns `401` for `/api/*`, except `/api/auth/*` and `/api/shared/attachments/*`).
3. **Server Component** ([src/app/page.tsx](src/app/page.tsx)) validates the session via `getSessionUserFromCookies()` and renders the client `<Workspace user={user} />`.
4. **API Route Handlers** (`export const runtime = "nodejs"`) validate inputs with [src/lib/validation.ts](src/lib/validation.ts), query PostgreSQL/PostGIS through `getPool()` in [src/lib/db.ts](src/lib/db.ts), and return GeoJSON or JSON responses.

---

## 2. Frontend & UI Guide (File Map)

### Global Setup, Layout & Styling
- **[src/app/layout.tsx](src/app/layout.tsx)**: Root HTML layout; imports `maplibre-gl/dist/maplibre-gl.css` and `globals.css`, and injects an inline pre-hydration script checking `localStorage.getItem('parcelscout_theme')` to apply the `dark` class without theme flash.
- **[src/app/globals.css](src/app/globals.css)**: Defines Material-inspired RGB CSS variables (`--c-surface-*`, `--c-primary*`, `--c-outline*`, `--c-error*`) for `:root` (light) and `html.dark` (dark), custom scrollbars, `.dual-range-input` slider thumb styles, and MapLibre control overrides.
- **[tailwind.config.ts](tailwind.config.ts)**: Configures `darkMode: "class"`, maps Tailwind color tokens (`surface-container-*`, `primary-container`, `on-surface`, etc.) to CSS variables with alpha support, plus custom spacing (`space-xs`–`space-xl`, `gutter`, `margin`), typography (`headline-*`, `body-*`, `label-*`, `mono-data`), and `font-mono-data`.
- **[src/types/parcel.ts](src/types/parcel.ts)**: Central TypeScript domain interfaces (`PARCEL_STATUSES`, `ParcelStatus`, `AuthUser`, `ParcelGeoJsonFeature`, `ParcelFeatureCollection`, `ParcelDetail`, `ParcelNote`, `ParcelAttachment`, `ParcelFiltersMetadata`, `ActiveParcelFilters`, `DrawnAreaPolygon`).
- **[src/lib/status-styles.ts](src/lib/status-styles.ts)**: `PARCEL_STATUS_META` and `getStatusLabel()` mapping the 5 pipeline statuses (`unreviewed`, `shortlisted`, `in_due_diligence`, `rejected`, `acquired`) to display labels and hex colors (`#64748b`, `#10b981`, `#f59e0b`, `#ef4444`, `#2563eb`).
- **[src/lib/format.ts](src/lib/format.ts)**: `formatBdtCurrency()` formatting assessed values in Bangladeshi Taka (`BDT`) via `Intl.NumberFormat("en-BD")`.

### Pages
- **[src/app/page.tsx](src/app/page.tsx)**: Protected entry page (`export const dynamic = "force-dynamic"`). Reads session cookie on the server; redirects to `/login` if unauthenticated, otherwise renders `<Workspace user={user} />`.
- **[src/app/login/page.tsx](src/app/login/page.tsx)**: Client sign-in form (`POST /api/auth/login`) with show/hide password toggle, inline error alert, and link to `/register`.
- **[src/app/register/page.tsx](src/app/register/page.tsx)**: Client analyst registration form (`POST /api/auth/register`) with client-side password confirmation and minimum 8-character check.

### UI Components (`src/components/`)
- **[src/components/Workspace.tsx](src/components/Workspace.tsx)**: Top-level client state coordinator.
  - Fetches filter metadata once on mount (`GET /api/parcels/filters`).
  - Fetches matching parcels (`GET /api/parcels?...`) using an `AbortController` whenever `appliedFilters` change.
  - Tracks `selectedParcelId`, `basemap` (`"street" | "satellite"`), `activeFilterCount`, and updates parcel status in-memory when `onParcelUpdated` fires from the drawer.
  - Layout: `TopBar` (top) → `FilterSidebar` (left) + main workspace area (center) + `ParcelDetailDrawer` (right) → `BottomStatusStrip` (bottom).
  - *Note:* `<ParcelMap />` is currently commented out in `Workspace.tsx` (rendering a placeholder panel while keeping the full map implementation in `ParcelMap.tsx`).
- **[src/components/TopBar.tsx](src/components/TopBar.tsx)**: Top navigation bar (`h-14`) containing:
  - `[ParcelScout] GIS` brand badge.
  - `Street | Satellite` segmented basemap switcher.
  - `[ Dark ] / [ Light ]` theme toggle (persists to `localStorage.parcelscout_theme`).
  - Logged-in user name badge and `[ Logout ]` button (`POST /api/auth/logout`).
- **[src/components/FilterSidebar.tsx](src/components/FilterSidebar.tsx)**: Left control sidebar featuring:
  - Live parcel search input with autocomplete dropdown (matches `apn`, `owner_name`, `county`, `zoning_code`) and keyboard navigation.
  - Dual-handle acreage range slider + numeric min/max inputs bound by database `acreageBounds`.
  - Zoning code multi-select chips (populated dynamically from `GET /api/parcels/filters`).
  - Pipeline status checkboxes with colored status dots.
  - Infrastructure proximity inputs (`maxSubstationKm`, `maxLineKm`).
  - Drawn-area spatial filter trigger opening `<DrawnAreaModal />`.
  - `[ Apply Filters ]` and `[ Reset ]` actions.
- **[src/components/DrawnAreaModal.tsx](src/components/DrawnAreaModal.tsx)**: Interactive SVG spatial filter modal allowing analysts to draw a bounding box (`box` mode), click vertices (`polygon` mode), or paste raw GeoJSON `Polygon` coordinates to filter parcels via PostGIS `ST_Intersects`.
- **[src/components/ParcelMap.tsx](src/components/ParcelMap.tsx)**: MapLibre GL JS interactive map component using Esri World Street Map and Esri World Imagery HTTPS raster tiles, status-colored parcel fill/outline layers, hover tooltip (`APN`, acreage, status), zoom/scale controls, cursor coordinate reporting, and bbox viewport change callbacks.
- **[src/components/ParcelDirectory.tsx](src/components/ParcelDirectory.tsx)**: Sortable tabular parcel results component (supports sorting by `apn`, `acreage`, `assessed_value`, and `status`, plus active filter badges).
- **[src/components/ParcelDetailDrawer.tsx](src/components/ParcelDetailDrawer.tsx)**: Slide-over right dossier (`w-[390px]`, closes on `Esc`). Loads parcel detail, notes, and attachments in parallel (`Promise.all`), and provides:
  - Inline pipeline status editor (`PATCH /api/parcels/[id]`).
  - Acreage, assessed value (BDT), zoning, owner, centroid coordinates, and nearest substation / transmission line distances.
  - Team notes feed with add/delete (`POST` / `DELETE` on `/api/parcels/[id]/notes`).
  - File attachments upload/download/delete (`POST` / `GET` / `DELETE` on `/api/parcels/[id]/attachments`, 4 MB max).
- **[src/components/BottomStatusStrip.tsx](src/components/BottomStatusStrip.tsx)**: Footer status bar (`h-7`) showing loading dot, active filter count, selected APN, truncation warning (`Showing first 5,000...`), and live cursor `Lat / Lon`.

---

## 3. Backend Guide (File Map)

### Core Libraries & Runtime Hooks
- **[src/instrumentation.ts](src/instrumentation.ts)**: Next.js `register()` hook; aborts startup on Node.js runtime (skipping `phase-production-build`) if `JWT_SECRET` is missing or under 16 characters.
- **[src/middleware.ts](src/middleware.ts)**: Protects all app and `/api/*` routes (except `/api/auth/*`, `/api/shared/attachments/*`, static assets, and `/login`/`/register` redirects when already signed in).
- **[src/lib/db.ts](src/lib/db.ts)**: Exports `getPool()` using a `globalThis.__parcelScoutPgPool` singleton. Supports `DATABASE_URL` or `POSTGRES_URL`, auto-enables TLS (`rejectUnauthorized: false`) for `.neon.tech`, `.supabase.co`, `sslmode=require|verify-ca|verify-full`, or `DATABASE_SSL=true`, and uses serverless-friendly pool sizing (`max: 3`, `idleTimeoutMillis: 10_000`, `allowExitOnIdle: true`) on Vercel.
- **[src/lib/auth.ts](src/lib/auth.ts)**:
  - `signSessionToken()` / `verifySessionToken()` — HS256 JWT (`7 days`) via `jose`.
  - `signAttachmentShareToken()` / `verifyAttachmentShareToken()` — scoped HS256 share JWT (`purpose: "attachment_share"`, `parcelId`, `attachmentId`).
  - `attachSessionCookie()`, `clearSessionCookie()`, `getSessionUserFromCookies()`.
- **[src/lib/validation.ts](src/lib/validation.ts)**: Strict input sanitizers/validators (`isValidUuid`, `parseBboxParam`, `parseNonNegativeFloatParam`, `parseCsvStrings`, `isValidParcelStatus`, `parseStatusCsv`, `parseDrawnAreaParam`).
- **[src/lib/uploads.ts](src/lib/uploads.ts)**: Attachment helpers (`MAX_ATTACHMENT_BYTES = 4 MB`, `ensureAttachmentDataColumn()`, `sanitizeFilename()`, `normalizeFileType()`, `buildAttachmentDownloadResponse()`, `readAttachmentResponse()` which serves `file_data` `BYTEA` from Postgres with a legacy local-disk fallback).

### API Route Handlers (`src/app/api/`, all `runtime = "nodejs"`)
| Endpoint | File | Methods | Responsibility |
|---|---|---|---|
| `/api/auth/login` | [src/app/api/auth/login/route.ts](src/app/api/auth/login/route.ts) | `POST` | Validates credentials via `bcryptjs.compare`, enforces IP rate limit (15 failures / 5 min + 250 ms delay), sets JWT cookie |
| `/api/auth/register` | [src/app/api/auth/register/route.ts](src/app/api/auth/register/route.ts) | `POST` | Validates email/name/password, hashes password (`bcrypt` cost 12), inserts analyst, sets JWT cookie |
| `/api/auth/logout` | [src/app/api/auth/logout/route.ts](src/app/api/auth/logout/route.ts) | `POST` | Clears `parcelscout_session` cookie |
| `/api/auth/me` | [src/app/api/auth/me/route.ts](src/app/api/auth/me/route.ts) | `GET` | Verifies session JWT and fetches current user record from `users` |
| `/api/parcels` | [src/app/api/parcels/route.ts](src/app/api/parcels/route.ts) | `GET` | Builds dynamic parameterized PostGIS query (bbox, search, acreage, zoning, status, proximity, drawn polygon) and returns GeoJSON `FeatureCollection` (capped at 5,000 with `truncated` flag) |
| `/api/parcels/filters` | [src/app/api/parcels/filters/route.ts](src/app/api/parcels/filters/route.ts) | `GET` | Returns distinct zoning codes, acreage min/max, `parcel_status` enum values, dataset `ST_Extent` bbox, and infrastructure counts |
| `/api/parcels/[id]` | [src/app/api/parcels/[id]/route.ts](src/app/api/parcels/%5Bid%5D/route.ts) | `GET`, `PATCH` | Fetches full parcel detail + centroid + nearest infrastructure distances; `PATCH` updates `status` and `updated_at` |
| `/api/parcels/[id]/notes` | [src/app/api/parcels/[id]/notes/route.ts](src/app/api/parcels/%5Bid%5D/notes/route.ts) | `GET`, `POST` | Lists parcel notes (joined with `users`) and creates new notes (max 4,000 chars) |
| `/api/parcels/[id]/notes/[noteId]` | [src/app/api/parcels/[id]/notes/[noteId]/route.ts](src/app/api/parcels/%5Bid%5D/notes/%5BnoteId%5D/route.ts) | `DELETE` | Deletes a note after verifying `note.author_id === user.id` |
| `/api/parcels/[id]/attachments` | [src/app/api/parcels/[id]/attachments/route.ts](src/app/api/parcels/%5Bid%5D/attachments/route.ts) | `GET`, `POST` | Lists attachments metadata; `POST` parses `multipart/form-data`, validates `<= 4 MB`, and stores bytes in `parcel_attachments.file_data` |
| `/api/parcels/[id]/attachments/[attachmentId]` | [src/app/api/parcels/[id]/attachments/[attachmentId]/route.ts](src/app/api/parcels/%5Bid%5D/attachments/%5BattachmentId%5D/route.ts) | `GET`, `DELETE` | Streams binary download (`Content-Disposition: attachment`); `DELETE` enforces uploader ownership |
| `/api/parcels/[id]/attachments/[attachmentId]/share` | [src/app/api/parcels/[id]/attachments/[attachmentId]/share/route.ts](src/app/api/parcels/%5Bid%5D/attachments/%5BattachmentId%5D/share/route.ts) | `POST` | Generates a signed 7-day share URL (`/api/shared/attachments/[attachmentId]?token=...`) |
| `/api/shared/attachments/[attachmentId]` | [src/app/api/shared/attachments/[attachmentId]/route.ts](src/app/api/shared/attachments/%5BattachmentId%5D/route.ts) | `GET` | Publicly downloads a shared attachment after verifying the signed `token` |

---

## 4. Database Schema & Migrations

### Schema Files
- **[project.sql](project.sql)** — Base PostGIS schema:
  - **Extensions**: `uuid-ossp`, `postgis`.
  - **ENUM Types**:
    - `parcel_status`: `'unreviewed'`, `'shortlisted'`, `'in_due_diligence'`, `'rejected'`, `'acquired'`.
    - `layer_category`: `'transmission_line'`, `'substation'`, `'wetland'`, `'flood_zone'`, `'terrain_contour'`.
  - **Tables**:
    - `users` (`id UUID PK`, `email UNIQUE`, `full_name`, `role`, `created_at`)
    - `parcels` (`id UUID PK`, `apn`, `county`, `state`, `owner_name`, `zoning_code`, `assessed_value`, `acreage`, `status`, `data_source`, `geom GEOMETRY(MultiPolygon, 4326)`, `UNIQUE(apn, county, state)`)
    - `infrastructure_layers` (`id UUID PK`, `name`, `category`, `properties JSONB`, `geom GEOMETRY(Geometry, 4326)`)
    - `kml_features` (`id UUID PK`, `created_by FK -> users`, `folder_path`, `feature_name`, `style_config JSONB`, `geom GEOMETRY(Geometry, 4326)`, `source_filename`)
    - `parcel_notes` (`id UUID PK`, `parcel_id FK -> parcels ON DELETE CASCADE`, `author_id FK -> users ON DELETE SET NULL`, `content`, `created_at`)
    - `parcel_attachments` (`id UUID PK`, `parcel_id FK -> parcels ON DELETE CASCADE`, `uploaded_by FK -> users ON DELETE SET NULL`, `file_name`, `file_url`, `file_type`, `uploaded_at`)
  - **Indexes**: `GIST` spatial indexes (`idx_parcels_geom`, `idx_infra_geom`, `idx_kml_geom`) and B-tree attribute indexes (`idx_parcels_status`, `idx_parcels_acreage`, `idx_parcels_zoning`, `idx_infra_category`).
- **[db/migrations/002_auth_and_seed.sql](db/migrations/002_auth_and_seed.sql)** — Adds `users.password_hash TEXT` and seeds 80 synthetic `MultiPolygon` parcels in an 8×10 grid around Dhaka / Purbachal, Bangladesh (`5–400` acres).
- **[db/migrations/003_attachment_data.sql](db/migrations/003_attachment_data.sql)** — Adds `parcel_attachments.file_data BYTEA` so uploaded files persist in Neon/PostgreSQL without local disk.
- **[scripts/init-db.ts](scripts/init-db.ts)** (`npm run db:init`) — Idempotent database bootstrapper applying `project.sql` (if `parcels` does not exist) followed by migrations `002` and `003`.
- **[scripts/create-user.ts](scripts/create-user.ts)** (`npm run create-user`) — CLI tool that hashes passwords with `bcryptjs` and upserts analyst accounts.

---

## 5. Important SQL & PostGIS Queries Used

### 1) Main Spatial + Attribute Parcel Search (`GET /api/parcels` in [src/app/api/parcels/route.ts](src/app/api/parcels/route.ts))
Combines optional filters dynamically with parameterized `$1, $2, ...` placeholders (no SQL injection) and fetches `LIMIT 5001` (`MAX_FEATURES + 1`) to detect truncation:

```sql
SELECT
  parcels.id,
  parcels.apn,
  parcels.county,
  parcels.state,
  parcels.owner_name,
  parcels.assessed_value::float8 AS assessed_value,
  parcels.acreage::float8 AS acreage,
  parcels.zoning_code,
  parcels.status::text AS status,
  ST_X(ST_Centroid(parcels.geom))::float8 AS centroid_lng,
  ST_Y(ST_Centroid(parcels.geom))::float8 AS centroid_lat,
  (
    SELECT ROUND((MIN(ST_Distance(parcels.geom::geography, il.geom::geography)) / 1000.0)::numeric, 2)::float8
    FROM infrastructure_layers il
    WHERE il.category = 'substation'
  ) AS nearest_substation_km,
  (
    SELECT ROUND((MIN(ST_Distance(parcels.geom::geography, il.geom::geography)) / 1000.0)::numeric, 2)::float8
    FROM infrastructure_layers il
    WHERE il.category = 'transmission_line'
  ) AS nearest_line_km,
  ST_AsGeoJSON(parcels.geom)::json AS geometry
FROM parcels
WHERE
  -- 1. Viewport bounding box (uses GIST index via && operator):
  parcels.geom && ST_MakeEnvelope($1, $2, $3, $4, 4326)
  -- 2. Text search across APN, owner, county, state, zoning:
  AND (parcels.apn ILIKE $5 ESCAPE '\' OR COALESCE(parcels.owner_name, '') ILIKE $5 ESCAPE '\' ...)
  -- 3. Acreage / Zoning / Status filters:
  AND parcels.acreage >= $6 AND parcels.acreage <= $7
  AND parcels.zoning_code = ANY($8::text[])
  AND parcels.status = ANY($9::parcel_status[])
  -- 4. Infrastructure proximity in meters on Earth's spheroid (::geography):
  AND EXISTS (
    SELECT 1 FROM infrastructure_layers il
    WHERE il.category = 'substation'
      AND ST_DWithin(parcels.geom::geography, il.geom::geography, $10)
  )
  -- 5. User-drawn GeoJSON polygon intersection:
  AND ST_Intersects(
    parcels.geom,
    ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($11), 4326))
  )
ORDER BY parcels.apn ASC
LIMIT 5001;
```

### 2) Filter Metadata & Spatial Bounds (`GET /api/parcels/filters` in [src/app/api/parcels/filters/route.ts](src/app/api/parcels/filters/route.ts))
Executed in parallel via `Promise.all` to populate sidebar ranges, chips, enum values, and map initial bounds:

```sql
-- Distinct zoning codes
SELECT DISTINCT zoning_code
FROM parcels
WHERE zoning_code IS NOT NULL AND zoning_code <> ''
ORDER BY zoning_code ASC;

-- Acreage min/max & dataset bounding box using ST_Extent
SELECT
  MIN(acreage)::float8 AS min_acres,
  MAX(acreage)::float8 AS max_acres,
  ST_XMin(ST_Extent(geom))::float8 AS min_lng,
  ST_YMin(ST_Extent(geom))::float8 AS min_lat,
  ST_XMax(ST_Extent(geom))::float8 AS max_lng,
  ST_YMax(ST_Extent(geom))::float8 AS max_lat
FROM parcels;

-- Read all PostgreSQL ENUM values dynamically
SELECT unnest(enum_range(NULL::parcel_status))::text AS status;

-- Infrastructure counts
SELECT category::text AS category, COUNT(*)::int AS cnt
FROM infrastructure_layers
WHERE category IN ('substation', 'transmission_line')
GROUP BY category;
```

### 3) Parcel Detail & Pipeline Status Update (`GET` / `PATCH /api/parcels/[id]` in [src/app/api/parcels/[id]/route.ts](src/app/api/parcels/%5Bid%5D/route.ts))
Updates status and returns the enriched record in a single round-trip using `RETURNING`:

```sql
UPDATE parcels
SET status = $1::parcel_status,
    updated_at = NOW()
WHERE id = $2
RETURNING
  id, apn, county, state, owner_name, zoning_code,
  assessed_value::float8 AS assessed_value,
  acreage::float8 AS acreage,
  status::text AS status,
  data_source, created_at, updated_at,
  ST_X(ST_Centroid(geom))::float8 AS centroid_lng,
  ST_Y(ST_Centroid(geom))::float8 AS centroid_lat,
  ...;
```

### 4) Notes & Attachments with CTE Author Join ([notes/route.ts](src/app/api/parcels/%5Bid%5D/notes/route.ts), [attachments/route.ts](src/app/api/parcels/%5Bid%5D/attachments/route.ts))
Uses a writable CTE (`WITH inserted AS (...)`) so an `INSERT` immediately returns the joined `users.full_name` without a second query:

```sql
-- Create note and return author info in 1 query
WITH inserted AS (
  INSERT INTO parcel_notes (parcel_id, author_id, content)
  VALUES ($1, $2, $3)
  RETURNING id, parcel_id, author_id, content, created_at
)
SELECT i.*, u.full_name AS author_name, u.email AS author_email
FROM inserted i
LEFT JOIN users u ON u.id = i.author_id;

-- Store attachment binary directly in BYTEA for stateless serverless hosting
WITH inserted AS (
  INSERT INTO parcel_attachments (id, parcel_id, uploaded_by, file_name, file_url, file_type, file_data)
  VALUES ($1, $2, $3, $4, $5, $6, $7)
  RETURNING id, parcel_id, uploaded_by, file_name, file_url, file_type, uploaded_at
)
SELECT i.*, u.full_name AS uploaded_by_name
FROM inserted i
LEFT JOIN users u ON u.id = i.uploaded_by;
```

### 5) Synthetic Dhaka Parcel Grid Seed ([db/migrations/002_auth_and_seed.sql](db/migrations/002_auth_and_seed.sql))
Generates an 8×10 grid (`generate_series`) centered near Dhaka/Purbachal (`90.365°E, 23.790°N`), constructs rectangles with `ST_MakeEnvelope`, wraps them as `MultiPolygon` via `ST_Multi`, and computes geodesic acreage via `ST_Area(geom::geography) / 4046.8564224`:

```sql
ST_Multi(ST_MakeEnvelope(..., 4326)) AS geom,
ROUND((ST_Area(geom::geography) / 4046.8564224)::numeric, 2) AS acreage
...
ON CONFLICT (apn, county, state) DO NOTHING;
```

### 6) User Upsert CLI ([scripts/create-user.ts](scripts/create-user.ts))
```sql
INSERT INTO users (email, full_name, role, password_hash)
VALUES ($1, $2, 'analyst', $3)
ON CONFLICT (email) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      role = 'analyst',
      password_hash = EXCLUDED.password_hash
RETURNING id, email, full_name;
```

---

## 6. Oral Exam Quick-Reference Talking Points

- **Why `::geography` in `ST_Distance`, `ST_DWithin`, and `ST_Area`?**  
  Stored geometries use `SRID 4326` (degrees). Casting to `::geography` performs calculations on the WGS84 spheroid in **meters** and **square meters**, instead of meaningless degree units.
- **Why `&&` with `ST_MakeEnvelope`?**  
  `&&` performs a fast 2D bounding-box overlap check against the `GIST` index (`idx_parcels_geom`), avoiding full table scans.
- **Why `ST_MakeValid` on `drawnArea`?**  
  User-drawn polygons can have self-intersections or winding issues; `ST_MakeValid` repairs geometry before `ST_Intersects` runs.
- **Why `LIMIT 5001` (`MAX_FEATURES + 1`)?**  
  Fetching one extra row detects whether results exceeded 5,000 (`truncated: true`) without running a separate `COUNT(*)` query.
- **Why `jose` instead of `jsonwebtoken`?**  
  Next.js `middleware.ts` runs in the **Edge Runtime**, which lacks Node `crypto` APIs; `jose` uses standard Web Crypto APIs so it works in both Edge Middleware and Node.js route handlers.
- **Why `BYTEA` for attachments?**  
  Serverless platforms like Vercel have a read-only/ephemeral filesystem. Storing attachment bytes (≤ 4 MB) in Neon `parcel_attachments.file_data` keeps uploads persistent across invocations with zero external storage setup.
- **Why `globalThis` for `pg.Pool`?**  
  Prevents Next.js hot reloads (dev) and warm serverless container reuses (prod) from exhausting PostgreSQL connection limits.

---

## 7. Running Locally (Docker) & Deploying (Vercel + Neon)

### Local Docker Quick Start
```bash
cp .env.example .env
# Set POSTGRES_PASSWORD, DATABASE_URL, and JWT_SECRET (`openssl rand -base64 48`)
docker compose up --build
```
Create a user via CLI or register at `/register`:
```bash
docker compose exec web npm run create-user -- \
  --email analyst@parcelscout.local \
  --name "Alex Rivera" \
  --password "StrongPassword123!"
```

### Vercel + Neon Deployment
1. Provision a **Neon** PostgreSQL database and copy the pooled `DATABASE_URL` (`?sslmode=require`).
2. Initialize schema + seed data + attachment column:
   ```bash
   DATABASE_URL="postgresql://..." npm run db:init
   ```
3. Set `DATABASE_URL` and `JWT_SECRET` in **Vercel Project Settings → Environment Variables**.
4. Push to GitHub and deploy on Vercel (`npm run build`).
