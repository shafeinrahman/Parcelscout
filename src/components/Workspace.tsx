"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BottomStatusStrip } from "@/components/BottomStatusStrip";
import { FilterSidebar } from "@/components/FilterSidebar";
import { ParcelDetailDrawer } from "@/components/ParcelDetailDrawer";
// Map view commented out for demo purposes:
// import { ParcelMap } from "@/components/ParcelMap";
import { TopBar, type BasemapMode } from "@/components/TopBar";
import type {
  ActiveParcelFilters,
  AuthUser,
  ParcelDetail,
  ParcelFeatureCollection,
  ParcelFiltersMetadata,
  ParcelGeoJsonFeature,
} from "@/types/parcel";

interface WorkspaceProps {
  user: AuthUser;
}

const EMPTY_FILTERS: ActiveParcelFilters = {
  search: "",
  minAcres: null,
  maxAcres: null,
  zoning: [],
  statuses: [],
  maxSubstationKm: null,
  maxLineKm: null,
  drawnArea: null,
};

function appendFilterParams(
  params: URLSearchParams,
  filters: ActiveParcelFilters
): void {
  if (filters.search.trim()) {
    params.set("q", filters.search.trim());
  }
  if (filters.minAcres !== null) {
    params.set("minAcres", String(filters.minAcres));
  }
  if (filters.maxAcres !== null) {
    params.set("maxAcres", String(filters.maxAcres));
  }
  if (filters.zoning.length > 0) {
    params.set("zoning", filters.zoning.join(","));
  }
  if (filters.statuses.length > 0) {
    params.set("status", filters.statuses.join(","));
  }
  if (filters.maxSubstationKm !== null) {
    params.set("maxSubstationKm", String(filters.maxSubstationKm));
  }
  if (filters.maxLineKm !== null) {
    params.set("maxLineKm", String(filters.maxLineKm));
  }
  if (filters.drawnArea !== null) {
    params.set("drawnArea", JSON.stringify(filters.drawnArea));
  }
}

export function Workspace({ user }: WorkspaceProps) {
  const [basemap, setBasemap] = useState<BasemapMode>("street");
  const [metadata, setMetadata] = useState<ParcelFiltersMetadata | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);

  const [appliedFilters, setAppliedFilters] =
    useState<ActiveParcelFilters>(EMPTY_FILTERS);
  // const [currentBbox, setCurrentBbox] = useState<string | null>(null);

  const [allParcels, setAllParcels] = useState<ParcelGeoJsonFeature[]>([]);
  const [geojson, setGeojson] = useState<ParcelFeatureCollection | null>(null);
  const [parcelsLoading, setParcelsLoading] = useState(true);
  const [parcelsError, setParcelsError] = useState<string | null>(null);

  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  // const [focusTarget, setFocusTarget] = useState<{
  //   id: string;
  //   lng: number;
  //   lat: number;
  // } | null>(null);
  // const [cursorCoords, setCursorCoords] = useState<{
  //   lng: number;
  //   lat: number;
  // } | null>(null);

  const fetchAbortRef = useRef<AbortController | null>(null);

  // Fetch filter metadata & initial dataset bounds on mount
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/parcels/filters", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Failed to load filters (${res.status})`);
        }
        return (await res.json()) as ParcelFiltersMetadata;
      })
      .then((data) => {
        setMetadata(data);
        setMetadataLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setMetadataLoading(false);
      });

    return () => controller.abort();
  }, []);

  // Fetch matching parcels whenever applied filters change
  useEffect(() => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    const params = new URLSearchParams();
    appendFilterParams(params, appliedFilters);
    const qs = params.toString();

    setParcelsLoading(true);
    setParcelsError(null);

    fetch(`/api/parcels${qs ? `?${qs}` : ""}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            payload.error ?? `Failed to load parcels (${res.status})`
          );
        }
        return (await res.json()) as ParcelFeatureCollection;
      })
      .then((data) => {
        setGeojson(data);
        if (!qs) {
          setAllParcels(data.features);
        }
        setParcelsLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setParcelsError(
          err instanceof Error ? err.message : "Failed to load parcels."
        );
        setParcelsLoading(false);
      });

    return () => controller.abort();
  }, [appliedFilters]);

  const activeFilterCount = useMemo(() => {
    const searchActive = appliedFilters.search.trim().length > 0 ? 1 : 0;
    const acreageActive =
      appliedFilters.minAcres !== null || appliedFilters.maxAcres !== null
        ? 1
        : 0;
    const substationActive = appliedFilters.maxSubstationKm !== null ? 1 : 0;
    const lineActive = appliedFilters.maxLineKm !== null ? 1 : 0;
    const drawnAreaActive = appliedFilters.drawnArea !== null ? 1 : 0;
    return (
      searchActive +
      acreageActive +
      appliedFilters.zoning.length +
      appliedFilters.statuses.length +
      substationActive +
      lineActive +
      drawnAreaActive
    );
  }, [appliedFilters]);

  // const handleViewportChange = useCallback((bbox: string) => {
  //   setCurrentBbox(bbox);
  // }, []);

  const handleApplyFilters = useCallback((nextFilters: ActiveParcelFilters) => {
    setAppliedFilters(nextFilters);
  }, []);

  const handleResetFilters = useCallback(() => {
    setAppliedFilters(EMPTY_FILTERS);
  }, []);

  const handleSelectParcel = useCallback(
    (id: string, coords?: { lng: number; lat: number }) => {
      void coords;
      setSelectedParcelId(id);
    },
    []
  );

  const handleCloseDrawer = useCallback(() => {
    setSelectedParcelId(null);
  }, []);

  const handleParcelUpdated = useCallback((updated: ParcelDetail) => {
    const updateFeatureList = (features: ParcelGeoJsonFeature[]) =>
      features.map((feat) =>
        feat.id === updated.id
          ? {
              ...feat,
              properties: {
                ...feat.properties,
                status: updated.status,
              },
            }
          : feat
      );

    setAllParcels((prev) => updateFeatureList(prev));
    setGeojson((prev) =>
      prev
        ? {
            ...prev,
            features: updateFeatureList(prev.features),
          }
        : prev
    );
  }, []);

  const selectedApn = useMemo(() => {
    if (!selectedParcelId || !geojson) {
      return null;
    }
    return (
      geojson.features.find((f) => f.id === selectedParcelId)?.properties.apn ??
      allParcels.find((f) => f.id === selectedParcelId)?.properties.apn ??
      null
    );
  }, [selectedParcelId, geojson, allParcels]);

  return (
    <div className="h-screen w-screen flex flex-col bg-surface-container-lowest overflow-hidden">
      <TopBar
        user={user}
        basemap={basemap}
        onBasemapChange={setBasemap}
      />

      <div className="flex-1 flex overflow-hidden min-h-0">
        <FilterSidebar
          metadata={metadata}
          metadataLoading={metadataLoading}
          appliedFilters={appliedFilters}
          activeFilterCount={activeFilterCount}
          resultCount={geojson?.count ?? 0}
          allParcels={allParcels}
          matchingParcels={geojson?.features ?? []}
          selectedParcelId={selectedParcelId}
          onSelectParcel={handleSelectParcel}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
        />

        <main className="flex-1 flex overflow-hidden min-w-0 bg-surface-container-lowest">
          {/* Map view commented out for demo purposes:
          <ParcelMap
            basemap={basemap}
            geojson={geojson}
            loading={parcelsLoading}
            error={parcelsError}
            selectedParcelId={selectedParcelId}
            focusTarget={focusTarget}
            drawnArea={appliedFilters.drawnArea}
            initialBounds={metadata?.bounds ?? null}
            activeFilterCount={activeFilterCount}
            onViewportChange={handleViewportChange}
            onSelectParcel={(id) => handleSelectParcel(id)}
            onCursorMove={setCursorCoords}
            onResetFilters={handleResetFilters}
          />
          */}
          {parcelsError ? (
            <div className="p-space-md">
              <div
                role="alert"
                className="px-space-md py-space-sm bg-error-container border border-error rounded-DEFAULT font-mono-data text-body-sm text-on-error-container"
              >
                {parcelsError}
              </div>
            </div>
          ) : (
            <div
              className="flex-1 h-full bg-surface-container-lowest"
              aria-label="Map placeholder"
            />
          )}
        </main>

        <ParcelDetailDrawer
          parcelId={selectedParcelId}
          currentUser={user}
          onClose={handleCloseDrawer}
          onParcelUpdated={handleParcelUpdated}
        />
      </div>

      <BottomStatusStrip
        parcelCount={geojson?.count ?? 0}
        loading={parcelsLoading}
        truncated={geojson?.truncated ?? false}
        activeFilterCount={activeFilterCount}
        cursorCoords={null}
        selectedApn={selectedApn}
      />
    </div>
  );
}
