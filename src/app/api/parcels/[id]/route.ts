import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { isValidParcelStatus, isValidUuid } from "@/lib/validation";
import type { ParcelDetail, ParcelStatus } from "@/types/parcel";

export const runtime = "nodejs";

interface ParcelDetailRow {
  id: string;
  apn: string;
  county: string;
  state: string;
  owner_name: string | null;
  zoning_code: string | null;
  assessed_value: number | null;
  acreage: number;
  status: ParcelStatus;
  data_source: string | null;
  created_at: Date;
  updated_at: Date;
  centroid_lng: number;
  centroid_lat: number;
  nearest_substation_km: number | null;
  nearest_line_km: number | null;
}

const PARCEL_DETAIL_SELECT = `
  id,
  apn,
  county,
  state,
  owner_name,
  zoning_code,
  assessed_value::float8 AS assessed_value,
  acreage::float8 AS acreage,
  status::text AS status,
  data_source,
  created_at,
  updated_at,
  ST_X(ST_Centroid(geom))::float8 AS centroid_lng,
  ST_Y(ST_Centroid(geom))::float8 AS centroid_lat,
  (
    SELECT ROUND((MIN(ST_Distance(parcels.geom::geography, il.geom::geography)) / 1000.0)::numeric, 2)::float8
    FROM infrastructure_layers il
    WHERE il.category = 'substation'
  ) AS nearest_substation_km,
  (
    SELECT ROUND((MIN(ST_Distance(parcels.geom::geography, il.geom::geography)) / 1000.0)::numeric, 2)::float8
    FROM infrastructure_layers il
    WHERE il.category = 'transmission_line'
  ) AS nearest_line_km
`;

function mapRowToDetail(row: ParcelDetailRow): ParcelDetail {
  return {
    id: row.id,
    apn: row.apn,
    county: row.county,
    state: row.state,
    owner_name: row.owner_name,
    zoning_code: row.zoning_code,
    assessed_value: row.assessed_value,
    acreage: row.acreage,
    status: row.status,
    data_source: row.data_source,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
    centroid: {
      lng: row.centroid_lng,
      lat: row.centroid_lat,
    },
    nearest_substation_km: row.nearest_substation_km,
    nearest_line_km: row.nearest_line_km,
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid parcel ID." }, { status: 400 });
  }

  const pool = getPool();
  const result = await pool.query<ParcelDetailRow>(
    `SELECT ${PARCEL_DETAIL_SELECT}
     FROM parcels
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
  }

  return NextResponse.json(mapRowToDetail(row), { status: 200 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: { id: string } }
): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid parcel ID." }, { status: 400 });
  }

  let body: { status?: unknown };
  try {
    body = (await request.json()) as { status?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!isValidParcelStatus(body.status)) {
    return NextResponse.json(
      { error: "Invalid parcel status value." },
      { status: 400 }
    );
  }

  const pool = getPool();
  const result = await pool.query<ParcelDetailRow>(
    `UPDATE parcels
     SET status = $1::parcel_status,
         updated_at = NOW()
     WHERE id = $2
     RETURNING ${PARCEL_DETAIL_SELECT}`,
    [body.status, id]
  );

  const row = result.rows[0];
  if (!row) {
    return NextResponse.json({ error: "Parcel not found." }, { status: 404 });
  }

  return NextResponse.json(mapRowToDetail(row), { status: 200 });
}

