import { NextResponse } from "next/server";
import { getSessionUserFromCookies } from "@/lib/auth";
import { getPool } from "@/lib/db";
import type { ParcelFiltersMetadata, ParcelStatus } from "@/types/parcel";

export const runtime = "nodejs";

interface ZoningRow {
  zoning_code: string;
}

interface BoundsRow {
  min_acres: number | null;
  max_acres: number | null;
  min_lng: number | null;
  min_lat: number | null;
  max_lng: number | null;
  max_lat: number | null;
}

interface StatusRow {
  status: ParcelStatus;
}

interface InfraCountRow {
  category: string;
  cnt: number;
}

export async function GET(): Promise<NextResponse> {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pool = getPool();

  const [zoningRes, boundsRes, statusRes, infraRes] = await Promise.all([
    pool.query<ZoningRow>(
      `SELECT DISTINCT zoning_code
       FROM parcels
       WHERE zoning_code IS NOT NULL AND zoning_code <> ''
       ORDER BY zoning_code ASC`
    ),
    pool.query<BoundsRow>(
      `SELECT
         MIN(acreage)::float8 AS min_acres,
         MAX(acreage)::float8 AS max_acres,
         ST_XMin(ST_Extent(geom))::float8 AS min_lng,
         ST_YMin(ST_Extent(geom))::float8 AS min_lat,
         ST_XMax(ST_Extent(geom))::float8 AS max_lng,
         ST_YMax(ST_Extent(geom))::float8 AS max_lat
       FROM parcels`
    ),
    pool.query<StatusRow>(
      `SELECT unnest(enum_range(NULL::parcel_status))::text AS status`
    ),
    pool.query<InfraCountRow>(
      `SELECT category::text AS category, COUNT(*)::int AS cnt
       FROM infrastructure_layers
       WHERE category IN ('substation', 'transmission_line')
       GROUP BY category`
    ),
  ]);

  const b = boundsRes.rows[0];
  const minAcres = b?.min_acres !== null && b?.min_acres !== undefined ? Math.floor(b.min_acres) : 0;
  const maxAcres = b?.max_acres !== null && b?.max_acres !== undefined ? Math.ceil(b.max_acres) : 500;

  const hasGeoBounds =
    b?.min_lng !== null &&
    b?.min_lng !== undefined &&
    b?.min_lat !== null &&
    b?.min_lat !== undefined &&
    b?.max_lng !== null &&
    b?.max_lng !== undefined &&
    b?.max_lat !== null &&
    b?.max_lat !== undefined;

  let substations = 0;
  let transmissionLines = 0;
  for (const row of infraRes.rows) {
    if (row.category === "substation") {
      substations = row.cnt;
    } else if (row.category === "transmission_line") {
      transmissionLines = row.cnt;
    }
  }

  const responseBody: ParcelFiltersMetadata = {
    zoningCodes: zoningRes.rows.map((r) => r.zoning_code),
    acreageBounds: {
      min: minAcres,
      max: maxAcres > minAcres ? maxAcres : minAcres + 100,
    },
    statuses: statusRes.rows.map((r) => r.status),
    bounds: hasGeoBounds
      ? [b.min_lng!, b.min_lat!, b.max_lng!, b.max_lat!]
      : null,
    infrastructureCounts: {
      substations,
      transmissionLines,
    },
  };

  return NextResponse.json(responseBody, { status: 200 });
}

