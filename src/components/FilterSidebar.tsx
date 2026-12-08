"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DrawnAreaModal } from "@/components/DrawnAreaModal";
import { PARCEL_STATUS_META } from "@/lib/status-styles";
import type {
  ActiveParcelFilters,
  DrawnAreaPolygon,
  ParcelFiltersMetadata,
  ParcelGeoJsonFeature,
  ParcelStatus,
} from "@/types/parcel";

interface FilterSidebarProps {
  metadata: ParcelFiltersMetadata | null;
  metadataLoading: boolean;
  appliedFilters: ActiveParcelFilters;
  activeFilterCount: number;
  resultCount: number;
  allParcels: ParcelGeoJsonFeature[];
  matchingParcels: ParcelGeoJsonFeature[];
  selectedParcelId: string | null;
  onSelectParcel: (
    id: string,
    coords?: { lng: number; lat: number }
  ) => void;
  onApply: (filters: ActiveParcelFilters) => void;
  onReset: () => void;
}

export function FilterSidebar({
  metadata,
  metadataLoading,
  appliedFilters,
  activeFilterCount,
  resultCount,
  allParcels,
  matchingParcels,
  selectedParcelId,
  onSelectParcel,
  onApply,
  onReset,
}: FilterSidebarProps) {
  const boundsMin = metadata?.acreageBounds.min ?? 0;
  const boundsMax = metadata?.acreageBounds.max ?? 400;

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const [searchInput, setSearchInput] = useState<string>(appliedFilters.search);
  const [minInput, setMinInput] = useState<string>(String(boundsMin));
  const [maxInput, setMaxInput] = useState<string>(String(boundsMax));
  const [selectedZoning, setSelectedZoning] = useState<string[]>(
    appliedFilters.zoning
  );
  const [selectedStatuses, setSelectedStatuses] = useState<ParcelStatus[]>(
    appliedFilters.statuses
  );
  const [maxSubstationInput, setMaxSubstationInput] = useState<string>(
    appliedFilters.maxSubstationKm !== null
      ? String(appliedFilters.maxSubstationKm)
      : ""
  );
  const [maxLineInput, setMaxLineInput] = useState<string>(
    appliedFilters.maxLineKm !== null ? String(appliedFilters.maxLineKm) : ""
  );
  const [drawnAreaDraft, setDrawnAreaDraft] =
    useState<DrawnAreaPolygon | null>(appliedFilters.drawnArea);
  const [drawModalOpen, setDrawModalOpen] = useState(false);

  // Sync draft state when metadata or appliedFilters reset externally
  useEffect(() => {
    setSearchInput(appliedFilters.search);
    setMinInput(
      appliedFilters.minAcres !== null
        ? String(appliedFilters.minAcres)
        : String(boundsMin)
    );
    setMaxInput(
      appliedFilters.maxAcres !== null
        ? String(appliedFilters.maxAcres)
        : String(boundsMax)
    );
    setSelectedZoning(appliedFilters.zoning);
    setSelectedStatuses(appliedFilters.statuses);
    setMaxSubstationInput(
      appliedFilters.maxSubstationKm !== null
        ? String(appliedFilters.maxSubstationKm)
        : ""
    );
    setMaxLineInput(
      appliedFilters.maxLineKm !== null
        ? String(appliedFilters.maxLineKm)
        : ""
    );
    setDrawnAreaDraft(appliedFilters.drawnArea);
  }, [appliedFilters, boundsMin, boundsMax]);

  const parsedMin = Number(minInput);
  const parsedMax = Number(maxInput);
  const sliderMin = Number.isFinite(parsedMin)
    ? Math.max(boundsMin, Math.min(parsedMin, boundsMax))
    : boundsMin;
  const sliderMax = Number.isFinite(parsedMax)
    ? Math.min(boundsMax, Math.max(parsedMax, sliderMin))
    : boundsMax;

  const span = Math.max(1, boundsMax - boundsMin);
  const leftPercent = ((sliderMin - boundsMin) / span) * 100;
  const rightPercent = 100 - ((sliderMax - boundsMin) / span) * 100;

  function toggleZoning(code: string) {
    setSelectedZoning((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function toggleStatus(status: ParcelStatus) {
    setSelectedStatuses((prev) =>
      prev.includes(status)
        ? prev.filter((s) => s !== status)
        : [...prev, status]
    );
  }

  function parseOptionalDistance(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0) {
      return null;
    }
    return n;
  }

  function buildNextFilters(
    overrideDrawnArea?: DrawnAreaPolygon | null
  ): ActiveParcelFilters {
    const rawMin = minInput.trim() === "" ? boundsMin : Number(minInput);
    const rawMax = maxInput.trim() === "" ? boundsMax : Number(maxInput);

    const clampedMin = Number.isFinite(rawMin)
      ? Math.max(boundsMin, Math.min(rawMin, boundsMax))
      : boundsMin;
    const clampedMax = Number.isFinite(rawMax)
      ? Math.min(boundsMax, Math.max(rawMax, clampedMin))
      : boundsMax;

    setMinInput(String(clampedMin));
    setMaxInput(String(clampedMax));

    const nextSubKm = parseOptionalDistance(maxSubstationInput);
    const nextLineKm = parseOptionalDistance(maxLineInput);
    setMaxSubstationInput(nextSubKm !== null ? String(nextSubKm) : "");
    setMaxLineInput(nextLineKm !== null ? String(nextLineKm) : "");

    const resolvedArea =
      overrideDrawnArea !== undefined ? overrideDrawnArea : drawnAreaDraft;

    return {
      search: searchInput.trim(),
      minAcres: clampedMin > boundsMin ? clampedMin : null,
      maxAcres: clampedMax < boundsMax ? clampedMax : null,
      zoning: selectedZoning,
      statuses: selectedStatuses,
      maxSubstationKm: nextSubKm,
      maxLineKm: nextLineKm,
      drawnArea: resolvedArea,
    };
  }

  function handleApply() {
    onApply(buildNextFilters());
  }

  function handleResetClick() {
    setSearchInput("");
    setMinInput(String(boundsMin));
    setMaxInput(String(boundsMax));
    setSelectedZoning([]);
    setSelectedStatuses([]);
    setMaxSubstationInput("");
    setMaxLineInput("");
    setDrawnAreaDraft(null);
    onReset();
  }

  const availableStatuses =
    metadata?.statuses ??
    (["unreviewed", "shortlisted", "in_due_diligence", "rejected", "acquired"] as ParcelStatus[]);

  const substationCount = metadata?.infrastructureCounts.substations ?? 0;
  const lineCount = metadata?.infrastructureCounts.transmissionLines ?? 0;

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const searchSource =
    matchingParcels.length > 0 || activeFilterCount > 0
      ? matchingParcels
      : allParcels;

  const realtimeMatches = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) {
      return [];
    }
    return searchSource
      .filter((feat) => {
        const p = feat.properties;
        return (
          p.apn.toLowerCase().includes(q) ||
          (p.owner_name ?? "").toLowerCase().includes(q) ||
          p.county.toLowerCase().includes(q) ||
          p.state.toLowerCase().includes(q) ||
          (p.zoning_code ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 15);
  }, [searchSource, searchInput]);

  function handlePickRealtimeParcel(feat: ParcelGeoJsonFeature) {
    setSearchInput(feat.properties.apn);
    setDropdownOpen(false);
    onSelectParcel(feat.id, {
      lng: feat.properties.centroid_lng,
      lat: feat.properties.centroid_lat,
    });
  }

  return (
    <aside className="w-[320px] bg-surface-container-lowest border-r border-outline-variant flex flex-col shrink-0 z-20 select-none">
      {/* Header Strip */}
      <div className="h-9 bg-surface-container-low border-b border-outline-variant flex items-center justify-between px-space-md shrink-0">
        <div className="flex items-center gap-1.5 text-label-md text-on-surface font-semibold">
          <svg
            className="w-3.5 h-3.5 text-on-surface"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          <span>[ Search &amp; Filters ]</span>
        </div>
        {activeFilterCount > 0 && (
          <span className="px-1.5 py-0.5 bg-primary-container text-on-primary font-mono-data text-[10px] rounded-DEFAULT">
            {activeFilterCount} ACTIVE
          </span>
        )}
      </div>

      {/* Scrollable Filter Body */}
      <div className="flex-1 overflow-y-auto p-space-md flex flex-col gap-space-md">
        {/* Realtime Search + Autocomplete Dropdown */}
        <div ref={searchContainerRef} className="relative flex flex-col gap-space-xs">
          <label
            htmlFor="parcel-search-input"
            className="text-label-sm uppercase font-semibold text-on-surface"
          >
            [ Search Parcel ]
          </label>
          <div className="relative flex items-center">
            <input
              id="parcel-search-input"
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={dropdownOpen && searchInput.trim().length > 0}
              aria-controls="parcel-search-listbox"
              value={searchInput}
              onFocus={() => {
                if (searchInput.trim().length > 0) {
                  setDropdownOpen(true);
                }
              }}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setDropdownOpen(e.target.value.trim().length > 0);
                setHighlightedIndex(0);
              }}
              onKeyDown={(e) => {
                if (
                  dropdownOpen &&
                  realtimeMatches.length > 0 &&
                  e.key === "ArrowDown"
                ) {
                  e.preventDefault();
                  setHighlightedIndex((prev) =>
                    (prev + 1) % realtimeMatches.length
                  );
                } else if (
                  dropdownOpen &&
                  realtimeMatches.length > 0 &&
                  e.key === "ArrowUp"
                ) {
                  e.preventDefault();
                  setHighlightedIndex((prev) =>
                    prev <= 0 ? realtimeMatches.length - 1 : prev - 1
                  );
                } else if (e.key === "Escape") {
                  setDropdownOpen(false);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const chosen =
                    dropdownOpen && realtimeMatches[highlightedIndex];
                  if (chosen) {
                    handlePickRealtimeParcel(chosen);
                  } else {
                    setDropdownOpen(false);
                    handleApply();
                  }
                }
              }}
              placeholder="Type APN, owner, zoning..."
              className="w-full h-8 pl-space-sm pr-12 border border-outline-variant bg-surface-container-lowest text-on-surface font-mono-data text-mono-data rounded-DEFAULT focus:outline-none focus:border-primary placeholder:text-outline"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDropdownOpen(false);
                  onApply({
                    ...buildNextFilters(),
                    search: "",
                  });
                }}
                className="absolute right-2 font-mono-data text-[10px] uppercase text-outline hover:text-on-surface cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {dropdownOpen && searchInput.trim().length > 0 && (
            <ul
              id="parcel-search-listbox"
              role="listbox"
              aria-label="Matching parcels"
              className="absolute left-0 right-0 top-full mt-1 z-40 max-h-64 overflow-y-auto border border-outline-variant bg-surface-container-lowest rounded-DEFAULT shadow-lg divide-y divide-outline-variant"
            >
              {realtimeMatches.length === 0 ? (
                <li className="px-space-sm py-2 font-mono-data text-[11px] text-outline">
                  No parcels match &quot;{searchInput.trim()}&quot;
                </li>
              ) : (
                realtimeMatches.map((feat, idx) => {
                  const p = feat.properties;
                  const meta = PARCEL_STATUS_META[p.status];
                  const isActive = idx === highlightedIndex;
                  const isSelected = p.id === selectedParcelId;
                  return (
                    <li
                      key={p.id}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handlePickRealtimeParcel(feat);
                      }}
                      className={
                        isActive || isSelected
                          ? "px-space-sm py-1.5 bg-surface-container-high cursor-pointer flex flex-col gap-0.5"
                          : "px-space-sm py-1.5 hover:bg-surface-container-low cursor-pointer flex flex-col gap-0.5"
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-data text-label-sm font-semibold text-on-surface">
                          {p.apn}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-data text-[10px] text-on-surface-variant">
                          <span
                            className="w-2 h-2 rounded-DEFAULT border border-black/15"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden="true"
                          />
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-on-surface-variant truncate">
                        {p.owner_name ?? "Unknown"} · {p.zoning_code ?? "—"} ·{" "}
                        {p.acreage.toFixed(1)} AC
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Acreage Extent */}
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase font-semibold text-on-surface">
              [ Acreage Extent ]
            </span>
            <span className="font-mono-data text-mono-data text-on-surface-variant">
              {sliderMin} - {sliderMax} AC
            </span>
          </div>

          {/* Dual Slider Wireframe Track */}
          <div className="py-2.5 px-1">
            <div className="relative w-full h-1.5 bg-surface-container-highest border border-outline-variant rounded-DEFAULT flex items-center">
              <div
                className="absolute h-full bg-secondary"
                style={{
                  left: `${leftPercent}%`,
                  right: `${rightPercent}%`,
                }}
              />
              <input
                type="range"
                aria-label="Minimum acreage"
                min={boundsMin}
                max={boundsMax}
                step={1}
                value={sliderMin}
                disabled={metadataLoading}
                onChange={(e) => {
                  const next = Math.min(Number(e.target.value), sliderMax);
                  setMinInput(String(next));
                }}
                className="dual-range-input absolute inset-0 w-full h-full m-0 z-10"
              />
              <input
                type="range"
                aria-label="Maximum acreage"
                min={boundsMin}
                max={boundsMax}
                step={1}
                value={sliderMax}
                disabled={metadataLoading}
                onChange={(e) => {
                  const next = Math.max(Number(e.target.value), sliderMin);
                  setMaxInput(String(next));
                }}
                className="dual-range-input absolute inset-0 w-full h-full m-0 z-20"
              />
            </div>
          </div>

          {/* Min/Max Number Inputs */}
          <div className="grid grid-cols-2 gap-space-sm pt-0.5">
            <label className="flex items-center border border-outline-variant px-space-xs h-7 bg-surface-container-lowest rounded-DEFAULT focus-within:border-primary">
              <span className="font-mono-data text-label-sm text-outline mr-1">
                MIN:
              </span>
              <input
                type="number"
                min={boundsMin}
                max={boundsMax}
                value={minInput}
                onChange={(e) => setMinInput(e.target.value)}
                aria-label="Minimum acres input"
                className="w-full font-mono-data text-mono-data bg-transparent text-on-surface focus:outline-none"
              />
            </label>
            <label className="flex items-center border border-outline-variant px-space-xs h-7 bg-surface-container-lowest rounded-DEFAULT focus-within:border-primary">
              <span className="font-mono-data text-label-sm text-outline mr-1">
                MAX:
              </span>
              <input
                type="number"
                min={boundsMin}
                max={boundsMax}
                value={maxInput}
                onChange={(e) => setMaxInput(e.target.value)}
                aria-label="Maximum acres input"
                className="w-full font-mono-data text-mono-data bg-transparent text-on-surface focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Zoning Classification Multi-Select Chips */}
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase font-semibold text-on-surface">
              [ Zoning Classification ]
            </span>
            <span className="font-mono-data text-[11px] text-outline">
              {selectedZoning.length === 0
                ? "ALL"
                : `${selectedZoning.length} SEL`}
            </span>
          </div>

          {metadataLoading ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-7 w-24 bg-surface-container-low border border-outline-variant rounded-DEFAULT animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(metadata?.zoningCodes ?? []).map((code) => {
                const isSelected = selectedZoning.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleZoning(code)}
                    aria-pressed={isSelected}
                    className={
                      isSelected
                        ? "px-space-sm py-1 border border-primary bg-primary-container text-on-primary font-mono-data text-label-sm rounded-DEFAULT cursor-pointer transition-colors"
                        : "px-space-sm py-1 border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-mono-data text-label-sm rounded-DEFAULT cursor-pointer transition-colors"
                    }
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Status Pipeline Checkboxes with Colored Dots */}
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase font-semibold text-on-surface">
              [ Status Pipeline ]
            </span>
            <span className="font-mono-data text-[11px] text-outline">
              {selectedStatuses.length === 0
                ? "ALL"
                : `${selectedStatuses.length} SEL`}
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            {availableStatuses.map((status) => {
              const meta = PARCEL_STATUS_META[status];
              const isChecked = selectedStatuses.includes(status);
              return (
                <label
                  key={status}
                  className="flex items-center justify-between gap-space-sm cursor-pointer group"
                >
                  <div className="flex items-center gap-space-sm">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleStatus(status)}
                      className="sr-only"
                    />
                    <span
                      className={
                        isChecked
                          ? "w-3.5 h-3.5 border border-primary bg-primary rounded-DEFAULT flex items-center justify-center shrink-0"
                          : "w-3.5 h-3.5 border border-outline-variant bg-surface-container-lowest rounded-DEFAULT flex items-center justify-center shrink-0 group-hover:border-outline"
                      }
                    >
                      {isChecked && (
                        <svg
                          className="w-2.5 h-2.5 text-on-primary"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.5"
                          aria-hidden="true"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-DEFAULT shrink-0 border border-black/15"
                      style={{ backgroundColor: meta.color }}
                      aria-hidden="true"
                    />
                    <span
                      className={
                        isChecked
                          ? "text-body-sm text-on-surface font-semibold"
                          : "text-body-sm text-on-surface-variant group-hover:text-on-surface"
                      }
                    >
                      {meta.label}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Distance to Substation / Transmission Line */}
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase font-semibold text-on-surface">
              [ Proximity (km) ]
            </span>
            <span className="font-mono-data text-[10px] text-outline">
              {substationCount} SUB / {lineCount} LINE
            </span>
          </div>

          <div className="grid grid-cols-2 gap-space-sm pt-0.5">
            <label className="flex flex-col gap-1">
              <span className="font-mono-data text-[10px] uppercase text-outline">
                Max Substation
              </span>
              <div className="flex items-center border border-outline-variant px-space-xs h-7 bg-surface-container-lowest rounded-DEFAULT focus-within:border-primary">
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={maxSubstationInput}
                  onChange={(e) => setMaxSubstationInput(e.target.value)}
                  placeholder="Any"
                  aria-label="Maximum distance to substation in kilometers"
                  className="w-full font-mono-data text-mono-data bg-transparent text-on-surface focus:outline-none placeholder:text-outline"
                />
                <span className="font-mono-data text-[10px] text-outline ml-1">
                  KM
                </span>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-mono-data text-[10px] uppercase text-outline">
                Max Trans. Line
              </span>
              <div className="flex items-center border border-outline-variant px-space-xs h-7 bg-surface-container-lowest rounded-DEFAULT focus-within:border-primary">
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={maxLineInput}
                  onChange={(e) => setMaxLineInput(e.target.value)}
                  placeholder="Any"
                  aria-label="Maximum distance to transmission line in kilometers"
                  className="w-full font-mono-data text-mono-data bg-transparent text-on-surface focus:outline-none placeholder:text-outline"
                />
                <span className="font-mono-data text-[10px] text-outline ml-1">
                  KM
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Drawn Area Spatial Filter */}
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="text-label-sm uppercase font-semibold text-on-surface">
              [ Drawn Area ]
            </span>
            <span className="font-mono-data text-[11px] text-outline">
              {drawnAreaDraft
                ? `${Math.max(0, (drawnAreaDraft.coordinates[0]?.length ?? 1) - 1)} PTS`
                : "NONE"}
            </span>
          </div>

          <div className="flex items-center gap-space-xs pt-0.5">
            <button
              type="button"
              onClick={() => setDrawModalOpen(true)}
              className="flex-1 h-7 px-space-sm border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
            >
              {drawnAreaDraft ? "[ Edit Drawn Area ]" : "[ Draw Area ]"}
            </button>
            {drawnAreaDraft && (
              <button
                type="button"
                onClick={() => {
                  setDrawnAreaDraft(null);
                  onApply(buildNextFilters(null));
                }}
                className="h-7 px-space-sm border border-outline-variant bg-surface-container-lowest hover:bg-error-container hover:text-on-error-container text-outline font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="h-px bg-outline-variant w-full" />

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-space-sm pt-1">
          <button
            type="button"
            onClick={handleApply}
            className="h-8 bg-primary-container text-on-primary font-mono-data text-label-sm uppercase hover:bg-primary rounded-DEFAULT flex items-center justify-center cursor-pointer"
          >
            [ Apply Filters ]
          </button>
          <button
            type="button"
            onClick={handleResetClick}
            className="h-8 border border-outline-variant bg-surface-container-lowest text-on-surface font-mono-data text-label-sm uppercase hover:bg-surface-container-low rounded-DEFAULT flex items-center justify-center cursor-pointer"
          >
            [ Reset ]
          </button>
        </div>
      </div>

      {/* Sidebar Footer Summary */}
      <div className="p-space-sm bg-surface-container-low border-t border-outline-variant font-mono-data text-mono-data text-outline flex items-center justify-between shrink-0">
        <span>DISTRICT: DHAKA, BD</span>
        <span className="text-on-surface font-semibold">
          MATCH: {resultCount}
        </span>
      </div>

      {drawModalOpen && (
        <DrawnAreaModal
          open={drawModalOpen}
          bounds={metadata?.bounds ?? null}
          parcels={allParcels}
          initialPolygon={drawnAreaDraft}
          onApply={(poly) => {
            setDrawnAreaDraft(poly);
            onApply(buildNextFilters(poly));
          }}
          onClose={() => setDrawModalOpen(false)}
        />
      )}
    </aside>
  );
}
