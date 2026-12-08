"use client";

import { useEffect, useRef, useState } from "react";
import maplibregl, {
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";
import { getStatusLabel, PARCEL_STATUS_META } from "@/lib/status-styles";
import type { BasemapMode } from "@/components/TopBar";
import type {
  DrawnAreaPolygon,
  ParcelFeatureCollection,
  ParcelStatus,
} from "@/types/parcel";

interface ParcelMapProps {
  basemap: BasemapMode;
  geojson: ParcelFeatureCollection | null;
  loading: boolean;
  error: string | null;
  selectedParcelId: string | null;
  focusTarget?: { id: string; lng: number; lat: number } | null;
  drawnArea?: DrawnAreaPolygon | null;
  initialBounds: [number, number, number, number] | null;
  activeFilterCount: number;
  onViewportChange: (bbox: string) => void;
  onSelectParcel: (id: string) => void;
  onCursorMove: (coords: { lng: number; lat: number } | null) => void;
  onResetFilters: () => void;
}

interface HoverTooltip {
  x: number;
  y: number;
  apn: string;
  acreage: number;
  status: ParcelStatus;
}

const DEFAULT_CENTER: [number, number] = [90.45, 23.85];
const DEFAULT_ZOOM = 11.8;

function buildMapStyle(initialBasemap: BasemapMode): StyleSpecification {
  return {
    version: 8,
    sources: {
      "basemap-street": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "Tiles © Esri — Source: Esri, HERE, Garmin, © OpenStreetMap contributors",
      },
      "basemap-satellite": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution:
          "Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics",
      },
    },
    layers: [
      {
        id: "basemap-street-layer",
        type: "raster",
        source: "basemap-street",
        layout: {
          visibility: initialBasemap === "street" ? "visible" : "none",
        },
      },
      {
        id: "basemap-satellite-layer",
        type: "raster",
        source: "basemap-satellite",
        layout: {
          visibility: initialBasemap === "satellite" ? "visible" : "none",
        },
      },
    ],
  };
}

function getBboxFromMap(map: maplibregl.Map): string {
  const b = map.getBounds();
  return [
    b.getWest().toFixed(6),
    b.getSouth().toFixed(6),
    b.getEast().toFixed(6),
    b.getNorth().toFixed(6),
  ].join(",");
}

const STATUS_COLOR_MATCH: maplibregl.ExpressionSpecification = [
  "match",
  ["get", "status"],
  "unreviewed",
  PARCEL_STATUS_META.unreviewed.color,
  "shortlisted",
  PARCEL_STATUS_META.shortlisted.color,
  "in_due_diligence",
  PARCEL_STATUS_META.in_due_diligence.color,
  "rejected",
  PARCEL_STATUS_META.rejected.color,
  "acquired",
  PARCEL_STATUS_META.acquired.color,
  PARCEL_STATUS_META.unreviewed.color,
];

export function ParcelMap({
  basemap,
  geojson,
  loading,
  error,
  selectedParcelId,
  focusTarget,
  drawnArea,
  initialBounds,
  activeFilterCount,
  onViewportChange,
  onSelectParcel,
  onCursorMove,
  onResetFilters,
}: ParcelMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef(false);
  const hasFittedRef = useRef(false);
  const hoveredIdRef = useRef<string | null>(null);

  const initialBoundsRef = useRef(initialBounds);
  initialBoundsRef.current = initialBounds;

  const initialBasemapRef = useRef(basemap);
  const selectedIdRef = useRef(selectedParcelId);
  selectedIdRef.current = selectedParcelId;

  const drawnAreaRef = useRef(drawnArea ?? null);
  drawnAreaRef.current = drawnArea ?? null;

  const geojsonRef = useRef(geojson);
  geojsonRef.current = geojson;

  const onViewportChangeRef = useRef(onViewportChange);
  onViewportChangeRef.current = onViewportChange;

  const onSelectParcelRef = useRef(onSelectParcel);
  onSelectParcelRef.current = onSelectParcel;

  const onCursorMoveRef = useRef(onCursorMove);
  onCursorMoveRef.current = onCursorMove;

  const [tooltip, setTooltip] = useState<HoverTooltip | null>(null);

  // Initialize MapLibre once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const map = new maplibregl.Map({
      container,
      style: buildMapStyle(initialBasemapRef.current),
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    });

    mapRef.current = map;

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-left"
    );
    map.addControl(
      new maplibregl.ScaleControl({ maxWidth: 120, unit: "metric" }),
      "bottom-left"
    );

    let debounceTimer: number | null = null;

    map.on("style.load", () => {
      if (map.getSource("parcels")) {
        return;
      }
      mapLoadedRef.current = true;

      map.addSource("parcels", {
        type: "geojson",
        data: geojsonRef.current ?? {
          type: "FeatureCollection",
          features: [],
        },
        promoteId: "id",
      });

      map.addLayer({
        id: "parcels-fill",
        type: "fill",
        source: "parcels",
        paint: {
          "fill-color": STATUS_COLOR_MATCH,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.42,
            0.22,
          ],
        },
      });

      map.addLayer({
        id: "parcels-outline",
        type: "line",
        source: "parcels",
        paint: {
          "line-color": STATUS_COLOR_MATCH,
          "line-width": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            2.5,
            1.5,
          ],
        },
      });

      map.addSource("drawn-area", {
        type: "geojson",
        data: drawnAreaRef.current
          ? {
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  properties: {},
                  geometry: drawnAreaRef.current,
                },
              ],
            }
          : { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "drawn-area-fill",
        type: "fill",
        source: "drawn-area",
        paint: {
          "fill-color": "#2563eb",
          "fill-opacity": 0.12,
        },
      });

      map.addLayer({
        id: "drawn-area-outline",
        type: "line",
        source: "drawn-area",
        paint: {
          "line-color": "#2563eb",
          "line-width": 2,
          "line-dasharray": [3, 2],
        },
      });

      map.addLayer({
        id: "parcels-selected-fill",
        type: "fill",
        source: "parcels",
        filter: ["==", ["get", "id"], selectedIdRef.current ?? ""],
        paint: {
          "fill-color":
            initialBasemapRef.current === "satellite" ? "#38bdf8" : "#0c1014",
          "fill-opacity": 0.24,
        },
      });

      map.addLayer({
        id: "parcels-selected-outline",
        type: "line",
        source: "parcels",
        filter: ["==", ["get", "id"], selectedIdRef.current ?? ""],
        paint: {
          "line-color":
            initialBasemapRef.current === "satellite" ? "#38bdf8" : "#0c1014",
          "line-width": 3,
        },
      });

      const bounds = initialBoundsRef.current;
      if (bounds && !hasFittedRef.current) {
        hasFittedRef.current = true;
        map.fitBounds(
          [
            [bounds[0], bounds[1]],
            [bounds[2], bounds[3]],
          ],
          { padding: 48, animate: false }
        );
      }

      onViewportChangeRef.current(getBboxFromMap(map));
    });

    map.on("moveend", () => {
      if (!mapLoadedRef.current) {
        return;
      }
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        onViewportChangeRef.current(getBboxFromMap(map));
      }, 300);
    });

    map.on("mousemove", (e) => {
      onCursorMoveRef.current({
        lng: e.lngLat.lng,
        lat: e.lngLat.lat,
      });
    });

    map.on("mousemove", "parcels-fill", (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      if (!feature) {
        return;
      }

      const props = feature.properties as {
        id?: string;
        apn?: string;
        acreage?: number;
        status?: ParcelStatus;
      };
      const featureId =
        typeof props.id === "string"
          ? props.id
          : typeof feature.id === "string"
            ? feature.id
            : null;

      if (!featureId) {
        return;
      }

      if (hoveredIdRef.current && hoveredIdRef.current !== featureId) {
        map.setFeatureState(
          { source: "parcels", id: hoveredIdRef.current },
          { hover: false }
        );
      }

      hoveredIdRef.current = featureId;
      map.setFeatureState(
        { source: "parcels", id: featureId },
        { hover: true }
      );
      map.getCanvas().style.cursor = "pointer";

      setTooltip({
        x: e.point.x,
        y: e.point.y,
        apn: props.apn ?? "",
        acreage: Number(props.acreage ?? 0),
        status: props.status ?? "unreviewed",
      });
    });

    map.on("mouseleave", "parcels-fill", () => {
      if (hoveredIdRef.current) {
        map.setFeatureState(
          { source: "parcels", id: hoveredIdRef.current },
          { hover: false }
        );
        hoveredIdRef.current = null;
      }
      map.getCanvas().style.cursor = "";
      setTooltip(null);
    });

    map.on("click", "parcels-fill", (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const id = (feature?.properties as { id?: unknown } | undefined)?.id;
      if (typeof id === "string" && id) {
        setTooltip(null);
        onSelectParcelRef.current(id);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      resizeObserver.disconnect();
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Fit bounds when metadata bounds arrive after map load
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !initialBounds || hasFittedRef.current) {
      return;
    }
    hasFittedRef.current = true;
    map.fitBounds(
      [
        [initialBounds[0], initialBounds[1]],
        [initialBounds[2], initialBounds[3]],
      ],
      { padding: 48, animate: false }
    );
  }, [initialBounds]);

  // Switch basemap visibility without resetting camera or removing parcel layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) {
      return;
    }
    map.setLayoutProperty(
      "basemap-street-layer",
      "visibility",
      basemap === "street" ? "visible" : "none"
    );
    map.setLayoutProperty(
      "basemap-satellite-layer",
      "visibility",
      basemap === "satellite" ? "visible" : "none"
    );
    const highlightColor = basemap === "satellite" ? "#38bdf8" : "#0c1014";
    map.setPaintProperty("parcels-selected-fill", "fill-color", highlightColor);
    map.setPaintProperty(
      "parcels-selected-outline",
      "line-color",
      highlightColor
    );
  }, [basemap]);

  // Update GeoJSON source when parcels change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !geojson) {
      return;
    }
    const source = map.getSource("parcels") as GeoJSONSource | undefined;
    if (source) {
      source.setData(geojson as unknown as GeoJSON.FeatureCollection);
    }
  }, [geojson]);

  // Update drawn area overlay when drawnArea changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) {
      return;
    }
    const source = map.getSource("drawn-area") as GeoJSONSource | undefined;
    if (source) {
      source.setData(
        drawnArea
          ? {
              type: "FeatureCollection",
              features: [
                {
                  type: "Feature",
                  properties: {},
                  geometry: drawnArea as unknown as GeoJSON.Polygon,
                },
              ],
            }
          : { type: "FeatureCollection", features: [] }
      );
    }
  }, [drawnArea]);

  // Update selected parcel highlight filter
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) {
      return;
    }
    const filter: maplibregl.FilterSpecification = [
      "==",
      ["get", "id"],
      selectedParcelId ?? "",
    ];
    map.setFilter("parcels-selected-fill", filter);
    map.setFilter("parcels-selected-outline", filter);
  }, [selectedParcelId]);

  // Ease camera to focusTarget when selected from realtime search dropdown
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !focusTarget) {
      return;
    }
    map.easeTo({
      center: [focusTarget.lng, focusTarget.lat],
      zoom: Math.max(map.getZoom(), 13.4),
      duration: 450,
    });
  }, [focusTarget]);

  const showEmptyOverlay =
    !loading && !error && geojson !== null && geojson.features.length === 0;

  return (
    <div
      className="relative flex-1 h-full bg-surface-container-low overflow-hidden"
      onMouseLeave={() => {
        onCursorMove(null);
        setTooltip(null);
      }}
    >
      <div
        ref={containerRef}
        className="w-full h-full"
        aria-label="Interactive parcel map"
      />

      {/* Loading Indicator Pill */}
      {loading && (
        <div className="absolute top-3 right-3 z-20 px-space-sm py-1 bg-surface-container-lowest border border-outline-variant rounded-DEFAULT font-mono-data text-label-sm text-on-surface flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span>FETCHING PARCELS...</span>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-space-md py-space-xs bg-error-container border border-error rounded-DEFAULT font-mono-data text-body-sm text-on-error-container"
        >
          {error}
        </div>
      )}

      {/* Empty State Overlay */}
      {showEmptyOverlay && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-surface-container-lowest border border-outline-variant px-space-md py-space-sm rounded-DEFAULT flex items-center gap-space-md">
          <span className="font-mono-data text-body-sm text-on-surface">
            No parcels match your filters
          </span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="h-6 px-space-sm border border-outline-variant bg-surface-container-low hover:bg-surface-container-high font-mono-data text-label-sm uppercase text-on-surface rounded-DEFAULT cursor-pointer"
            >
              [ Reset ]
            </button>
          )}
        </div>
      )}

      {/* Hover Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-30 bg-surface-container-lowest border border-primary px-space-sm py-1 rounded-DEFAULT font-mono-data text-[11px] text-on-surface whitespace-nowrap"
          style={{
            left: `${tooltip.x + 14}px`,
            top: `${tooltip.y + 14}px`,
          }}
        >
          <div className="font-semibold">APN: {tooltip.apn}</div>
          <div className="text-on-surface-variant flex items-center gap-1.5">
            <span>{tooltip.acreage.toFixed(2)} AC</span>
            <span>|</span>
            <span>{getStatusLabel(tooltip.status)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
