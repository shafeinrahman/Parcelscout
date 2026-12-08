import {
  PARCEL_STATUSES,
  type DrawnAreaPolygon,
  type ParcelStatus,
} from "@/types/parcel";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export interface Bbox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export function parseBboxParam(raw: string): Bbox | null {
  const parts = raw.split(",").map((p) => p.trim());
  if (parts.length !== 4) {
    return null;
  }

  const nums = parts.map((p) => (p === "" ? NaN : Number(p)));
  if (nums.some((n) => !Number.isFinite(n))) {
    return null;
  }

  const minLng = nums[0]!;
  const minLat = nums[1]!;
  const maxLng = nums[2]!;
  const maxLat = nums[3]!;

  if (minLng < -180 || maxLng > 180 || minLat < -90 || maxLat > 90) {
    return null;
  }
  if (minLng >= maxLng || minLat >= maxLat) {
    return null;
  }

  return { minLng, minLat, maxLng, maxLat };
}

export function parseNonNegativeFloatParam(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function parseCsvStrings(raw: string): string[] | null {
  const items = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (items.length === 0) {
    return null;
  }
  return Array.from(new Set(items));
}

const STATUS_SET = new Set<string>(PARCEL_STATUSES);

export function isValidParcelStatus(value: unknown): value is ParcelStatus {
  return typeof value === "string" && STATUS_SET.has(value);
}

export function parseStatusCsv(raw: string): ParcelStatus[] | null {
  const items = parseCsvStrings(raw);
  if (!items) {
    return null;
  }
  for (const item of items) {
    if (!STATUS_SET.has(item)) {
      return null;
    }
  }
  return items as ParcelStatus[];
}

export function parseDrawnAreaParam(raw: string): DrawnAreaPolygon | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") {
    return null;
  }

  const candidate = parsed as { type?: unknown; coordinates?: unknown };
  if (candidate.type !== "Polygon" || !Array.isArray(candidate.coordinates)) {
    return null;
  }

  const rawOuterRing = candidate.coordinates[0];
  if (!Array.isArray(rawOuterRing) || rawOuterRing.length < 3 || rawOuterRing.length > 500) {
    return null;
  }

  const ring: number[][] = [];
  for (const pt of rawOuterRing) {
    if (!Array.isArray(pt) || pt.length < 2) {
      return null;
    }
    const lng = Number(pt[0]);
    const lat = Number(pt[1]);
    if (
      !Number.isFinite(lng) ||
      !Number.isFinite(lat) ||
      lng < -180 ||
      lng > 180 ||
      lat < -90 ||
      lat > 90
    ) {
      return null;
    }
    ring.push([lng, lat]);
  }

  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0]!, first[1]!]);
  }

  if (ring.length < 4) {
    return null;
  }

  return {
    type: "Polygon",
    coordinates: [ring],
  };
}

