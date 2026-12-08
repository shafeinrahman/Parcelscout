import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  parseBboxParam,
  parseCsvStrings,
  parseDrawnAreaParam,
  parseNonNegativeFloatParam,
  parseStatusCsv,
} from "@/lib/validation";
import type {
  GeoJsonMultiPolygon,
  GeoJsonPolygon,
  ParcelFeatureCollection,
  ParcelGeoJsonFeature,
  ParcelStatus,
} from "@/types/parcel";

export const runtime = "nodejs";

const MAX_FEATURES = 5000;

interface ParcelRow {
  id: string;
  apn: string;
  county: string;
  state: string;
  owner_name: string | null;
  assessed_value: number | null;
  acreage: number;
  zoning_code: string | null;
  status: ParcelStatus;
  centroid_lng: number;
  centroid_lat: number;
  nearest_substation_km: number | null;
  nearest_line_km: number | null;
  geometry: GeoJsonMultiPolygon | GeoJsonPolygon;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const rawBbox = searchParams.get("bbox");
  const rawSearch = searchParams.get("q");
  const rawMinAcres = searchParams.get("minAcres");
  const rawMaxAcres = searchParams.get("maxAcres");
  const rawZoning = searchParams.get("zoning");
  const rawStatus = searchParams.get("status");
  const rawMaxSubstationKm = searchParams.get("maxSubstationKm");
  const rawMaxLineKm = searchParams.get("maxLineKm");
  const rawDrawnArea = searchParams.get("drawnArea");

  const conditions: string[] = [];
  const params: Array<number | string | string[]> = [];

  if (rawBbox !== null && rawBbox.trim() !== "") {
    const bbox = parseBboxParam(rawBbox);
    if (!bbox) {
      return NextResponse.json(
        {
          error:
            "Invalid bbox parameter. Expected minLng,minLat,maxLng,maxLat.",
        },
        { status: 400 }
      );
    }
    const i = params.length + 1;
    params.push(bbox.minLng, bbox.minLat, bbox.maxLng, bbox.maxLat);
    conditions.push(`parcels.geom && ST_MakeEnvelope($${i}, $${i + 1}, $${i + 2}, $${i + 3}, 4326)`);
  }

  if (rawSearch !== null && rawSearch.trim() !== "") {
    const q = rawSearch.trim().slice(0, 120);
    params.push(`%${escapeLikePattern(q)}%`);
    const idx = params.length;
    conditions.push(
      `(parcels.apn ILIKE $${idx} ESCAPE '\\' OR COALESCE(parcels.owner_name, '') ILIKE $${idx} ESCAPE '\\' OR parcels.county ILIKE $${idx} ESCAPE '\\' OR parcels.state ILIKE $${idx} ESCAPE '\\' OR COALESCE(parcels.zoning_code, '') ILIKE $${idx} ESCAPE '\\')`
    );
  }

  let minAcres: number | null = null;
  if (rawMinAcres !== null && rawMinAcres.trim() !== "") {
    minAcres = parseNonNegativeFloatParam(rawMinAcres);
    if (minAcres === null) {
      return NextResponse.json(
        { error: "Invalid minAcres parameter." },
        { status: 400 }
      );
    }
    params.push(minAcres);
    conditions.push(`parcels.acreage >= $${params.length}`);
  }

  let maxAcres: number | null = null;
  if (rawMaxAcres !== null && rawMaxAcres.trim() !== "") {
    maxAcres = parseNonNegativeFloatParam(rawMaxAcres);
    if (maxAcres === null) {
      return NextResponse.json(
        { error: "Invalid maxAcres parameter." },
        { status: 400 }
      );
    }
    params.push(maxAcres);
    conditions.push(`parcels.acreage <= $${params.length}`);
  }

  if (minAcres !== null && maxAcres !== null && minAcres > maxAcres) {
    return NextResponse.json(
      { error: "minAcres cannot exceed maxAcres." },
      { status: 400 }
    );
  }

  if (rawZoning !== null && rawZoning.trim() !== "") {
    const zoningList = parseCsvStrings(rawZoning);
    if (!zoningList) {
      return NextResponse.json(
        { error: "Invalid zoning parameter." },
        { status: 400 }
      );
    }
    params.push(zoningList);
    conditions.push(`parcels.zoning_code = ANY($${params.length}::text[])`);
  }

  if (rawStatus !== null && rawStatus.trim() !== "") {
    const statusList = parseStatusCsv(rawStatus);
    if (!statusList) {
      return NextResponse.json(
        { error: "Invalid status parameter." },
        { status: 400 }
      );
    }
    params.push(statusList);
    conditions.push(`parcels.status = ANY($${params.length}::parcel_status[])`);
  }

  if (rawMaxSubstationKm !== null && rawMaxSubstationKm.trim() !== "") {
    const maxSubstationKm = parseNonNegativeFloatParam(rawMaxSubstationKm);
    if (maxSubstationKm === null) {
      return NextResponse.json(
        { error: "Invalid maxSubstationKm parameter." },
        { status: 400 }
      );
    }
    params.push(maxSubstationKm * 1000);
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM infrastructure_layers il
        WHERE il.category = 'substation'
          AND ST_DWithin(parcels.geom::geography, il.geom::geography, $${params.length})
      )`
    );
  }

  if (rawMaxLineKm !== null && rawMaxLineKm.trim() !== "") {
    const maxLineKm = parseNonNegativeFloatParam(rawMaxLineKm);
    if (maxLineKm === null) {
      return NextResponse.json(
        { error: "Invalid maxLineKm parameter." },
        { status: 400 }
      );
    }
    params.push(maxLineKm * 1000);
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM infrastructure_layers il
        WHERE il.category = 'transmission_line'
          AND ST_DWithin(parcels.geom::geography, il.geom::geography, $${params.length})
      )`
    );
  }

  if (rawDrawnArea !== null && rawDrawnArea.trim() !== "") {
    const drawnPolygon = parseDrawnAreaParam(rawDrawnArea);
    if (!drawnPolygon) {
      return NextResponse.json(
        { error: "Invalid drawnArea GeoJSON Polygon parameter." },
        { status: 400 }
      );
    }
    params.push(JSON.stringify(drawnPolygon));
    conditions.push(
      `ST_Intersects(parcels.geom, ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($${params.length}), 4326)))`
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const sql = `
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
    ${whereClause}
    ORDER BY parcels.apn ASC
    LIMIT ${MAX_FEATURES + 1}
  `;

  const pool = getPool();
  const result = await pool.query<ParcelRow>(sql, params);

  const truncated = result.rows.length > MAX_FEATURES;
  const slicedRows = truncated ? result.rows.slice(0, MAX_FEATURES) : result.rows;

  const features: ParcelGeoJsonFeature[] = slicedRows.map((row) => ({
    type: "Feature",
    id: row.id,
    geometry: row.geometry,
    properties: {
      id: row.id,
      apn: row.apn,
      county: row.county,
      state: row.state,
      owner_name: row.owner_name,
      assessed_value: row.assessed_value,
      acreage: row.acreage,
      zoning_code: row.zoning_code,
      status: row.status,
      centroid_lng: row.centroid_lng,
      centroid_lat: row.centroid_lat,
      nearest_substation_km: row.nearest_substation_km,
      nearest_line_km: row.nearest_line_km,
    },
  }));

  const body: ParcelFeatureCollection = {
    type: "FeatureCollection",
    features,
    truncated,
    count: features.length,
  };

  return NextResponse.json(body, { status: 200 });
}

