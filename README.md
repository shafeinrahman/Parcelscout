# ParcelScout (MVP)

Internal web GIS tool for land acquisition teams to inspect, filter, and review candidate land parcels.

## Scope (Strict MVP)

### Included Features
- **Authentication**: Internal email + password login (`bcryptjs` password hashing + `jose` HS256 JWT stored in an `httpOnly`, `sameSite=lax` session cookie). All routes and `/api/parcels*` endpoints require an authenticated session.
- **Interactive Parcel Map**: MapLibre GL JS map centered on the seeded Dhaka, Bangladesh parcel grid with:
  - **Street / Satellite** basemap switcher (OpenStreetMap and Esri World Imagery) preserving camera position and parcel overlays.
  - Status-colored parcel boundaries (`unreviewed`, `shortlisted`, `in_due_diligence`, `rejected`, `acquired`) loaded dynamically by viewport bounding box.
  - Hover polygon highlight + tooltip (`APN`, acreage, status) and click-to-open **read-only** parcel detail drawer (`Esc` or close button to dismiss).
  - Zoom controls, scale bar, and live cursor coordinates / result count strip.
- **Attribute Filters**: Acreage min/max dual slider & inputs, zoning classification multi-select chips, status pipeline checkboxes with indicator dots, Apply/Reset controls, active filter count, and truncation notice when capped at 5,000 features.

### Explicitly Out of Scope (Not Implemented)
- Infrastructure and environmental overlay layers (transmission lines, substations, wetlands, flood zones, terrain contours)
- Proximity / buffer spatial queries
- Map drawing and measurement tools
- KML / KMZ import or export
- Parcel notes and file attachments
- Status editing / pipeline mutations
- CSV, GeoJSON, or Shapefile exports
- User management UI
- Search by APN or address

---

## Prerequisites

- **Docker** & **Docker Compose** (v2+)
- For local non-Docker development: **Node.js 20+**, **npm**, and a **PostgreSQL 16 + PostGIS 3.4** database

---

## Quick Start (Docker)

1. **Create your environment file** from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Update `POSTGRES_PASSWORD`, `DATABASE_URL`, and generate a strong `JWT_SECRET`:
   ```bash
   openssl rand -base64 48
   ```

2. **Start PostGIS and the Next.js app**:
   ```bash
   docker compose up --build
   ```
   On first startup, PostgreSQL automatically executes [project.sql](project.sql) followed by [db/migrations/002_auth_and_seed.sql](db/migrations/002_auth_and_seed.sql), seeding ~80 synthetic parcels around Dhaka, Bangladesh.

3. **Create the first analyst account** (or register in the browser at `/register`):
   ```bash
   docker compose exec web npm run create-user -- \
     --email analyst@parcelscout.local \
     --name "Alex Rivera" \
     --password "StrongPassword123!"
   ```

4. **Open the application**:
   Visit [http://localhost:3000](http://localhost:3000) and sign in at `/login` or register at `/register`.

---

## Development Mode (Hot Reload)

Run the development compose override to mount the source directory and start `next dev`:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Or run locally against the Dockerized Postgres container:

```bash
docker compose up -d db
export DATABASE_URL="postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@localhost:5432/<POSTGRES_DB>"
export JWT_SECRET="<your-secret>"
npm install
npm run dev
```

---

## Creating & Updating Users

Analysts can register directly at `/register`, or you can use the CLI script to create/update analyst accounts (re-running with an existing `--email` updates `full_name` and `password_hash`):

```bash
# Inside Docker
docker compose exec web npm run create-user -- \
  --email user@company.com \
  --name "Jordan Lee" \
  --password "ChangeMe123!"

# Or locally
npm run create-user -- \
  --email user@company.com \
  --name "Jordan Lee" \
  --password "ChangeMe123!"
```

Passwords must be at least 8 characters.

---

## Project Structure

```text
├── project.sql                         # Base PostGIS schema (unmodified)
├── db/
│   └── migrations/
│       └── 002_auth_and_seed.sql       # Adds password_hash & seeds ~80 synthetic parcels
├── scripts/
│   └── create-user.ts                  # Password hashing & user upsert CLI
├── src/
│   ├── instrumentation.ts              # Fails fast on startup if JWT_SECRET is missing
│   ├── middleware.ts                   # Protects all routes except /login and /api/auth/*
│   ├── types/
│   │   └── parcel.ts                   # Strict TypeScript domain & GeoJSON types
│   ├── lib/
│   │   ├── auth.ts                     # jose JWT signing/verification & cookie helpers
│   │   ├── db.ts                       # Serverless-friendly pg.Pool singleton
│   │   ├── status-styles.ts            # Parcel status labels & map/UI colors
│   │   └── validation.ts               # Query parameter & UUID validation
│   ├── app/
│   │   ├── login/page.tsx              # Login screen
│   │   ├── page.tsx                    # Protected main map workspace
│   │   └── api/
│   │       ├── auth/{login,logout,me}/ # Auth route handlers (Node.js runtime)
│   │       └── parcels/                # GeoJSON bbox query, filters metadata, parcel detail
│   └── components/
│       ├── Workspace.tsx               # Client state coordinator
│       ├── TopBar.tsx                  # Brand, Street|Satellite toggle, user badge, logout
│       ├── FilterSidebar.tsx           # Acreage, zoning, and status filters
│       ├── ParcelMap.tsx               # MapLibre GL JS map & parcel layers
│       ├── ParcelDetailDrawer.tsx      # Slide-out read-only parcel dossier
│       └── BottomStatusStrip.tsx       # Parcel count, active filters, cursor coordinates
├── Dockerfile                          # Multi-stage production build (node:20-alpine)
├── docker-compose.yml                  # PostGIS + production web container
└── docker-compose.dev.yml              # Hot-reload dev override
```

---

## Deploying to Vercel Later

Vercel does not run the `docker-compose.yml` Postgres container, so use a managed PostgreSQL provider with **PostGIS** enabled (such as **Supabase** or **Neon**):

1. Provision a PostgreSQL database and ensure the `postgis` and `uuid-ossp` extensions are enabled.
2. Run [project.sql](project.sql) and then [db/migrations/002_auth_and_seed.sql](db/migrations/002_auth_and_seed.sql) against your managed database.
3. Create your initial internal user(s) locally with `DATABASE_URL` pointing to the managed database:
   ```bash
   DATABASE_URL="postgresql://..." npm run create-user -- --email ... --name "..." --password "..."
   ```
4. In Vercel Project Settings -> Environment Variables, configure:
   - `DATABASE_URL`: Managed Postgres connection string. Include `?sslmode=require` (or set `DATABASE_SSL=true`) because managed Postgres providers typically require TLS.
   - `JWT_SECRET`: A long random secret (at least 16+ characters, ideally 48+ random bytes).
   - `NODE_ENV`: `production` (set automatically by Vercel).
5. All API route handlers run on the Node.js runtime (`export const runtime = 'nodejs'`) and share a pooled `pg` client (`max: 5` on `globalThis`).
