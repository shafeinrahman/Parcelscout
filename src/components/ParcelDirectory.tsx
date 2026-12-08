"use client";

import { useMemo, useState } from "react";
import { formatBdtCurrency } from "@/lib/format";
import { PARCEL_STATUS_META } from "@/lib/status-styles";
import type {
  ActiveParcelFilters,
  ParcelFeatureCollection,
  ParcelGeoJsonFeature,
} from "@/types/parcel";

interface ParcelDirectoryProps {
  geojson: ParcelFeatureCollection | null;
  loading: boolean;
  error: string | null;
  selectedParcelId: string | null;
  appliedFilters: ActiveParcelFilters;
  activeFilterCount: number;
  onSelectParcel: (id: string) => void;
  onResetFilters: () => void;
}

type SortField = "apn" | "acreage" | "assessed_value" | "status";
type SortDir = "asc" | "desc";

export function ParcelDirectory({
  geojson,
  loading,
  error,
  selectedParcelId,
  appliedFilters,
  activeFilterCount,
  onSelectParcel,
  onResetFilters,
}: ParcelDirectoryProps) {
  const [sortField, setSortField] = useState<SortField>("apn");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  const sortedFeatures = useMemo<ParcelGeoJsonFeature[]>(() => {
    const list = [...(geojson?.features ?? [])];
    list.sort((a, b) => {
      const pa = a.properties;
      const pb = b.properties;
      let cmp = 0;
      if (sortField === "apn") {
        cmp = pa.apn.localeCompare(pb.apn);
      } else if (sortField === "acreage") {
        cmp = pa.acreage - pb.acreage;
      } else if (sortField === "assessed_value") {
        cmp = (pa.assessed_value ?? 0) - (pb.assessed_value ?? 0);
      } else if (sortField === "status") {
        cmp = pa.status.localeCompare(pb.status);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [geojson, sortField, sortDir]);

  const sortIndicator = (field: SortField) =>
    sortField === field ? (sortDir === "asc" ? " ▲" : " ▼") : "";

  return (
    <div className="flex-1 h-full flex flex-col bg-surface-container-low overflow-hidden min-w-0">
      {/* Directory Header Bar */}
      <div className="h-10 bg-surface-container-lowest border-b border-outline-variant px-space-md flex items-center justify-between gap-space-sm shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono-data text-label-md font-semibold text-on-surface uppercase">
            [ Parcel Search Results ]
          </span>
          <span className="font-mono-data text-label-sm text-outline">
            ({loading ? "..." : `${sortedFeatures.length} records`})
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono-data text-outline overflow-x-auto">
          {appliedFilters.search && (
            <span className="px-1.5 py-0.5 border border-outline-variant bg-surface-container-low rounded-DEFAULT text-on-surface">
              Q: &quot;{appliedFilters.search}&quot;
            </span>
          )}
          {appliedFilters.maxSubstationKm !== null && (
            <span className="px-1.5 py-0.5 border border-outline-variant bg-surface-container-low rounded-DEFAULT text-on-surface">
              SUB &le; {appliedFilters.maxSubstationKm}km
            </span>
          )}
          {appliedFilters.maxLineKm !== null && (
            <span className="px-1.5 py-0.5 border border-outline-variant bg-surface-container-low rounded-DEFAULT text-on-surface">
              LINE &le; {appliedFilters.maxLineKm}km
            </span>
          )}
          {appliedFilters.drawnArea && (
            <span className="px-1.5 py-0.5 border border-primary bg-primary-container text-on-primary rounded-DEFAULT">
              DRAWN AREA ACTIVE
            </span>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="m-space-md px-space-md py-space-sm bg-error-container border border-error rounded-DEFAULT font-mono-data text-body-sm text-on-error-container shrink-0"
        >
          {error}
        </div>
      )}

      {/* Results Table */}
      <div className="flex-1 overflow-auto">
        {loading && sortedFeatures.length === 0 ? (
          <div className="p-space-md flex flex-col gap-2">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-10 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT animate-pulse"
              />
            ))}
          </div>
        ) : sortedFeatures.length === 0 ? (
          <div className="h-full flex items-center justify-center p-space-xl">
            <div className="bg-surface-container-lowest border border-outline-variant px-space-lg py-space-md rounded-DEFAULT flex flex-col items-center gap-space-sm text-center max-w-md">
              <span className="font-mono-data text-body-sm font-semibold text-on-surface">
                No parcels match the active search &amp; filter criteria.
              </span>
              <span className="text-label-sm text-outline">
                Adjust acreage, zoning, distance, or drawn area bounds, or reset all filters.
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-1 h-8 px-space-md bg-primary-container text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT hover:bg-primary cursor-pointer"
                >
                  [ Reset All Filters ]
                </button>
              )}
            </div>
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-surface-container-low border-b border-outline-variant font-mono-data text-label-sm uppercase text-outline">
              <tr>
                <th className="py-2 px-space-md font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("apn")}
                    className="hover:text-on-surface cursor-pointer uppercase"
                  >
                    APN{sortIndicator("apn")}
                  </button>
                </th>
                <th className="py-2 px-space-sm font-semibold">Assessed Owner</th>
                <th className="py-2 px-space-sm font-semibold">District</th>
                <th className="py-2 px-space-sm font-semibold">Zoning</th>
                <th className="py-2 px-space-sm font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("acreage")}
                    className="hover:text-on-surface cursor-pointer uppercase"
                  >
                    Acreage{sortIndicator("acreage")}
                  </button>
                </th>
                <th className="py-2 px-space-sm font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("assessed_value")}
                    className="hover:text-on-surface cursor-pointer uppercase"
                  >
                    Value (BDT){sortIndicator("assessed_value")}
                  </button>
                </th>
                <th className="py-2 px-space-sm font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("status")}
                    className="hover:text-on-surface cursor-pointer uppercase"
                  >
                    Status{sortIndicator("status")}
                  </button>
                </th>
                <th className="py-2 px-space-md font-semibold text-right">
                  Centroid
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant bg-surface-container-lowest">
              {sortedFeatures.map((feature) => {
                const p = feature.properties;
                const statusMeta = PARCEL_STATUS_META[p.status];
                const isSelected = p.id === selectedParcelId;
                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectParcel(p.id)}
                    className={
                      isSelected
                        ? "bg-surface-container-high cursor-pointer"
                        : "hover:bg-surface-container-low cursor-pointer transition-colors"
                    }
                  >
                    <td className="py-2 px-space-md font-mono-data text-mono-data font-semibold text-on-surface whitespace-nowrap">
                      {p.apn}
                    </td>
                    <td className="py-2 px-space-sm text-body-sm text-on-surface max-w-[220px] truncate">
                      {p.owner_name ?? "—"}
                    </td>
                    <td className="py-2 px-space-sm font-mono-data text-label-sm text-on-surface-variant whitespace-nowrap">
                      {p.county}, {p.state}
                    </td>
                    <td className="py-2 px-space-sm font-mono-data text-label-sm text-on-surface-variant whitespace-nowrap">
                      {p.zoning_code ?? "—"}
                    </td>
                    <td className="py-2 px-space-sm font-mono-data text-mono-data text-on-surface text-right whitespace-nowrap">
                      {p.acreage.toFixed(2)} AC
                    </td>
                    <td className="py-2 px-space-sm font-mono-data text-mono-data text-on-surface text-right whitespace-nowrap">
                      {p.assessed_value !== null
                        ? formatBdtCurrency(p.assessed_value)
                        : "—"}
                    </td>
                    <td className="py-2 px-space-sm whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 border border-outline-variant bg-surface-container-low rounded-DEFAULT font-mono-data text-[11px] text-on-surface">
                        <span
                          className="w-2 h-2 rounded-DEFAULT border border-black/15 shrink-0"
                          style={{ backgroundColor: statusMeta.color }}
                          aria-hidden="true"
                        />
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="py-2 px-space-md font-mono-data text-[11px] text-outline text-right whitespace-nowrap">
                      {p.centroid_lat.toFixed(4)}°, {p.centroid_lng.toFixed(4)}°
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
