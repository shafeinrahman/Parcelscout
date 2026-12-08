-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 2. Custom ENUM types for workflow and layers
CREATE TYPE parcel_status AS ENUM (
    'unreviewed',
    'shortlisted',
    'in_due_diligence',
    'rejected',
    'acquired'
);

CREATE TYPE layer_category AS ENUM (
    'transmission_line',
    'substation',
    'wetland',
    'flood_zone',
    'terrain_contour'
);

-- 3. Users Profile Table (Links to Supabase Auth or custom auth)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) DEFAULT 'analyst', -- 'analyst'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Land Parcels Table (Core Cadastral Data)
-- Uses MULTIPOLYGON to support parcels split by roads or water
CREATE TABLE parcels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    apn VARCHAR(100) NOT NULL, -- Assessor Parcel Number
    county VARCHAR(100) NOT NULL,
    state VARCHAR(50) NOT NULL,
    owner_name VARCHAR(255),
    zoning_code VARCHAR(50),
    assessed_value NUMERIC(14, 2),
    acreage NUMERIC(10, 2) NOT NULL,
    status parcel_status DEFAULT 'unreviewed',
    data_source VARCHAR(100), -- e.g., 'county_download', 'regrid_api', 'manual'
    geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(apn, county, state)
);

-- 5. Public Infrastructure & Environmental Layers
-- Uses generic GEOMETRY so it can store Points (substations), 
-- LineStrings (transmission lines), and Polygons (wetlands/flood zones)
CREATE TABLE infrastructure_layers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    category layer_category NOT NULL,
    properties JSONB DEFAULT '{}'::jsonb, -- e.g., {"voltage_kv": 345, "flood_zone": "AE"}
    geom GEOMETRY(Geometry, 4326) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Custom KML/KMZ & User-Drawn Projects
-- Preserves folder hierarchy and visual styling so users can replace Google Earth
CREATE TABLE kml_features (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    folder_path VARCHAR(255) DEFAULT '/', -- e.g., '/Solar Sites/Phase 1'
    feature_name VARCHAR(255) NOT NULL,
    style_config JSONB DEFAULT '{}'::jsonb, -- {"stroke": "#FF0000", "fillOpacity": 0.4}
    geom GEOMETRY(Geometry, 4326) NOT NULL,
    source_filename VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Parcel Team Notes (Side Panel Collaboration)
CREATE TABLE parcel_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Parcel File Attachments (PDF Leases, Site Photos)
CREATE TABLE parcel_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL, -- S3 or Supabase Storage path
    file_type VARCHAR(50),
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- SPATIAL & ATTRIBUTE INDEXES (Critical for speed)
-- ==========================================
CREATE INDEX idx_parcels_geom ON parcels USING GIST (geom);
CREATE INDEX idx_parcels_status ON parcels (status);
CREATE INDEX idx_parcels_acreage ON parcels (acreage);
CREATE INDEX idx_parcels_zoning ON parcels (zoning_code);

CREATE INDEX idx_infra_geom ON infrastructure_layers USING GIST (geom);
CREATE INDEX idx_infra_category ON infrastructure_layers (category);

CREATE INDEX idx_kml_geom ON kml_features USING GIST (geom);