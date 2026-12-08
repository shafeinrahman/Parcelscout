-- Migration 002: Add password_hash to users and seed ~80 synthetic parcels around Dhaka, Bangladesh

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_hash TEXT;

WITH grid AS (
    SELECT
        r,
        c,
        (r * 10 + c) AS idx,
        -- Target acreage varied from 5 to 400 acres
        (5 + (((r * 10 + c) * 47 + ((r * 10 + c) % 7) * 29) % 396))::double precision AS target_acres,
        -- Aspect ratio between 0.85 and 1.25
        (0.85 + (((r * 10 + c) % 5) * 0.10))::double precision AS aspect,
        -- Cell center around Dhaka / Purbachal, Bangladesh (lng ~ 90.45, lat ~ 23.85)
        (90.365 + (c + 0.5) * 0.017) AS center_lng,
        (23.790 + (r + 0.5) * 0.015) AS center_lat
    FROM generate_series(0, 7) AS r
    CROSS JOIN generate_series(0, 9) AS c
),
geoms AS (
    SELECT
        idx,
        r,
        c,
        ST_Multi(
            ST_MakeEnvelope(
                center_lng - ((SQRT(target_acres * 4046.8564224 * aspect) / 101815.0) / 2.0),
                center_lat - ((SQRT(target_acres * 4046.8564224 / aspect) / 110755.0) / 2.0),
                center_lng + ((SQRT(target_acres * 4046.8564224 * aspect) / 101815.0) / 2.0),
                center_lat + ((SQRT(target_acres * 4046.8564224 / aspect) / 110755.0) / 2.0),
                4326
            )
        ) AS geom
    FROM grid
),
prepared AS (
    SELECT
        idx,
        'DHK-' || LPAD((10 + r)::text, 2, '0') || '-' || LPAD((100 + c * 8 + r)::text, 3, '0') AS apn,
        'Dhaka' AS county,
        'BD' AS state,
        (ARRAY[
            'Padma Agro & Fisheries Ltd.',
            'Meghna Industrial Holdings Ltd.',
            'Jamuna Solar Energy Ventures',
            'Bengal Delta Land Trust',
            'Purbachal Urban Developers Ltd.',
            'Dhaka Logistics & Warehousing Co.',
            'Turag Riverfront Estates Ltd.',
            'Shitalakshya Textile & Agro Ltd.',
            'Rahman Family Land Holdings',
            'Karnaphuli Infrastructure Corp.',
            'Barind Green Energy Partners',
            'Gazipur Hi-Tech Park Syndicate',
            'Sundarban Eco-Agro Enterprises',
            'Narayanganj Port Realty Ltd.',
            'Chowdhury & Sons Properties',
            'Bangla Grid & Power Development Co.'
        ])[1 + (idx % 16)] AS owner_name,
        (ARRAY[
            'AG-Agricultural',
            'AG-Agricultural',
            'IND-Industrial',
            'RES-Residential',
            'COM-Commercial'
        ])[1 + ((idx + (idx / 5)) % 5)] AS zoning_code,
        ROUND((ST_Area(geom::geography) / 4046.8564224)::numeric, 2) AS acreage,
        (ARRAY[
            'unreviewed',
            'unreviewed',
            'unreviewed',
            'unreviewed',
            'unreviewed',
            'shortlisted',
            'shortlisted',
            'in_due_diligence',
            'in_due_diligence',
            'rejected',
            'acquired'
        ])[1 + ((idx * 3 + (idx / 10)) % 11)]::parcel_status AS status,
        'seed' AS data_source,
        geom
    FROM geoms
)
INSERT INTO parcels (
    apn,
    county,
    state,
    owner_name,
    zoning_code,
    assessed_value,
    acreage,
    status,
    data_source,
    geom
)
SELECT
    apn,
    county,
    state,
    owner_name,
    zoning_code,
    ROUND(
        (
            acreage * CASE zoning_code
                WHEN 'AG-Agricultural' THEN 696000 + (idx % 7) * 54000
                WHEN 'RES-Residential' THEN 2340000 + (idx % 5) * 192000
                WHEN 'IND-Industrial' THEN 3120000 + (idx % 6) * 252000
                ELSE 4320000 + (idx % 4) * 336000
            END
        )::numeric,
        2
    ) AS assessed_value,
    acreage,
    status,
    data_source,
    geom
FROM prepared
ON CONFLICT (apn, county, state) DO NOTHING;
