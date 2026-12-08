export const PARCEL_STATUSES = [
  "unreviewed",
  "shortlisted",
  "in_due_diligence",
  "rejected",
  "acquired",
] as const;

export type ParcelStatus = (typeof PARCEL_STATUSES)[number];

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
}

export interface ParcelGeoJsonProperties {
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
}

export interface GeoJsonMultiPolygon {
  type: "MultiPolygon";
  coordinates: number[][][][];
}

export interface GeoJsonPolygon {
  type: "Polygon";
  coordinates: number[][][];
}

export interface DrawnAreaPolygon {
  type: "Polygon";
  coordinates: number[][][];
}

export interface ParcelGeoJsonFeature {
  type: "Feature";
  id: string;
  geometry: GeoJsonMultiPolygon | GeoJsonPolygon;
  properties: ParcelGeoJsonProperties;
}

export interface ParcelFeatureCollection {
  type: "FeatureCollection";
  features: ParcelGeoJsonFeature[];
  truncated: boolean;
  count: number;
}

export interface ParcelDetail {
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
  created_at: string;
  updated_at: string;
  centroid: {
    lng: number;
    lat: number;
  };
  nearest_substation_km: number | null;
  nearest_line_km: number | null;
}

export interface ParcelNote {
  id: string;
  parcel_id: string;
  author_id: string | null;
  author_name: string;
  author_email: string | null;
  content: string;
  created_at: string;
}

export interface ParcelAttachment {
  id: string;
  parcel_id: string;
  uploaded_by: string | null;
  uploaded_by_name: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  uploaded_at: string;
}

export interface ParcelFiltersMetadata {
  zoningCodes: string[];
  acreageBounds: {
    min: number;
    max: number;
  };
  statuses: ParcelStatus[];
  bounds: [number, number, number, number] | null;
  infrastructureCounts: {
    substations: number;
    transmissionLines: number;
  };
}

export interface ActiveParcelFilters {
  search: string;
  minAcres: number | null;
  maxAcres: number | null;
  zoning: string[];
  statuses: ParcelStatus[];
  maxSubstationKm: number | null;
  maxLineKm: number | null;
  drawnArea: DrawnAreaPolygon | null;
}

