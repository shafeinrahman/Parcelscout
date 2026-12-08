"use client";

import { useMemo, useRef, useState } from "react";
import { PARCEL_STATUS_META } from "@/lib/status-styles";
import type { DrawnAreaPolygon, ParcelGeoJsonFeature } from "@/types/parcel";

interface DrawnAreaModalProps {
  open: boolean;
  bounds: [number, number, number, number] | null;
  parcels: ParcelGeoJsonFeature[];
  initialPolygon: DrawnAreaPolygon | null;
  onApply: (polygon: DrawnAreaPolygon | null) => void;
  onClose: () => void;
}

type DrawMode = "box" | "polygon";

const SVG_WIDTH = 520;
const SVG_HEIGHT = 340;
const PADDING = 24;

function buildBoxPolygon(
  p1: [number, number],
  p2: [number, number]
): DrawnAreaPolygon {
  const minLng = Math.min(p1[0], p2[0]);
  const maxLng = Math.max(p1[0], p2[0]);
  const minLat = Math.min(p1[1], p2[1]);
  const maxLat = Math.max(p1[1], p2[1]);
  return {
    type: "Polygon",
    coordinates: [
      [
        [Number(minLng.toFixed(6)), Number(minLat.toFixed(6))],
        [Number(maxLng.toFixed(6)), Number(minLat.toFixed(6))],
        [Number(maxLng.toFixed(6)), Number(maxLat.toFixed(6))],
        [Number(minLng.toFixed(6)), Number(maxLat.toFixed(6))],
        [Number(minLng.toFixed(6)), Number(minLat.toFixed(6))],
      ],
    ],
  };
}

export function DrawnAreaModal({
  open,
  bounds,
  parcels,
  initialPolygon,
  onApply,
  onClose,
}: DrawnAreaModalProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [mode, setMode] = useState<DrawMode>("box");
  const [draftPolygon, setDraftPolygon] = useState<DrawnAreaPolygon | null>(
    initialPolygon
  );
  const [polyVertices, setPolyVertices] = useState<[number, number][]>([]);
  const [dragStart, setDragStart] = useState<[number, number] | null>(null);
  const [dragCurrent, setDragCurrent] = useState<[number, number] | null>(null);
  const [geoJsonText, setGeoJsonText] = useState<string>(
    initialPolygon ? JSON.stringify(initialPolygon, null, 2) : ""
  );
  const [geoJsonError, setGeoJsonError] = useState<string | null>(null);

  const viewBounds = useMemo<[number, number, number, number]>(() => {
    if (bounds) {
      const lngPad = Math.max(0.01, (bounds[2] - bounds[0]) * 0.12);
      const latPad = Math.max(0.01, (bounds[3] - bounds[1]) * 0.12);
      return [
        bounds[0] - lngPad,
        bounds[1] - latPad,
        bounds[2] + lngPad,
        bounds[3] + latPad,
      ];
    }
    return [90.35, 23.78, 90.55, 23.92];
  }, [bounds]);

  if (!open) {
    return null;
  }

  const [minLng, minLat, maxLng, maxLat] = viewBounds;
  const lngSpan = Math.max(0.0001, maxLng - minLng);
  const latSpan = Math.max(0.0001, maxLat - minLat);
  const innerW = SVG_WIDTH - PADDING * 2;
  const innerH = SVG_HEIGHT - PADDING * 2;

  function toSvg(lng: number, lat: number): [number, number] {
    const x = PADDING + ((lng - minLng) / lngSpan) * innerW;
    const y = PADDING + (1 - (lat - minLat) / latSpan) * innerH;
    return [x, y];
  }

  function fromClientEvent(clientX: number, clientY: number): [number, number] {
    const svg = svgRef.current;
    if (!svg) {
      return [minLng, minLat];
    }
    const rect = svg.getBoundingClientRect();
    const relX = Math.max(
      0,
      Math.min(innerW, ((clientX - rect.left) / rect.width) * SVG_WIDTH - PADDING)
    );
    const relY = Math.max(
      0,
      Math.min(innerH, ((clientY - rect.top) / rect.height) * SVG_HEIGHT - PADDING)
    );
    const lng = minLng + (relX / innerW) * lngSpan;
    const lat = minLat + (1 - relY / innerH) * latSpan;
    return [Number(lng.toFixed(6)), Number(lat.toFixed(6))];
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const pt = fromClientEvent(e.clientX, e.clientY);
    if (mode === "box") {
      setDragStart(pt);
      setDragCurrent(pt);
      setGeoJsonError(null);
    } else {
      setPolyVertices((prev) => [...prev, pt]);
      setDraftPolygon(null);
      setGeoJsonError(null);
    }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (mode !== "box" || !dragStart) {
      return;
    }
    setDragCurrent(fromClientEvent(e.clientX, e.clientY));
  }

  function handlePointerUp() {
    if (mode !== "box" || !dragStart || !dragCurrent) {
      return;
    }
    const dLng = Math.abs(dragCurrent[0] - dragStart[0]);
    const dLat = Math.abs(dragCurrent[1] - dragStart[1]);
    if (dLng > 0.0005 && dLat > 0.0005) {
      const box = buildBoxPolygon(dragStart, dragCurrent);
      setDraftPolygon(box);
      setGeoJsonText(JSON.stringify(box, null, 2));
      setPolyVertices([]);
    }
    setDragStart(null);
    setDragCurrent(null);
  }

  function handleFinishPolygon() {
    if (polyVertices.length < 3) {
      setGeoJsonError("Place at least 3 vertices to close a polygon.");
      return;
    }
    const first = polyVertices[0]!;
    const ring = [...polyVertices, [first[0], first[1]]];
    const poly: DrawnAreaPolygon = {
      type: "Polygon",
      coordinates: [ring],
    };
    setDraftPolygon(poly);
    setGeoJsonText(JSON.stringify(poly, null, 2));
    setPolyVertices([]);
    setGeoJsonError(null);
  }

  function handleApplyGeoJsonText() {
    const trimmed = geoJsonText.trim();
    if (!trimmed) {
      setDraftPolygon(null);
      setGeoJsonError(null);
      return;
    }
    try {
      const parsed = JSON.parse(trimmed) as {
        type?: unknown;
        coordinates?: unknown;
      };
      if (
        parsed.type !== "Polygon" ||
        !Array.isArray(parsed.coordinates) ||
        !Array.isArray(parsed.coordinates[0]) ||
        parsed.coordinates[0].length < 4
      ) {
        setGeoJsonError(
          'Expected GeoJSON Polygon: {"type":"Polygon","coordinates":[[[lng,lat],...]]}'
        );
        return;
      }
      const poly = parsed as DrawnAreaPolygon;
      setDraftPolygon(poly);
      setPolyVertices([]);
      setGeoJsonError(null);
    } catch {
      setGeoJsonError("Invalid JSON syntax.");
    }
  }

  function handleClear() {
    setDraftPolygon(null);
    setPolyVertices([]);
    setDragStart(null);
    setDragCurrent(null);
    setGeoJsonText("");
    setGeoJsonError(null);
  }

  function handleSaveAndApply() {
    if (polyVertices.length >= 3 && !draftPolygon) {
      const first = polyVertices[0]!;
      const poly: DrawnAreaPolygon = {
        type: "Polygon",
        coordinates: [[...polyVertices, [first[0], first[1]]]],
      };
      onApply(poly);
      onClose();
      return;
    }
    onApply(draftPolygon);
    onClose();
  }

  const activePreviewPolygon =
    dragStart && dragCurrent
      ? buildBoxPolygon(dragStart, dragCurrent)
      : draftPolygon;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Draw spatial filter area"
    >
      <div className="w-full max-w-[620px] bg-surface-container-lowest border border-outline-variant rounded-DEFAULT flex flex-col overflow-hidden">
        {/* Header */}
        <div className="h-11 bg-surface-container-low border-b border-outline-variant px-space-md flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono-data text-label-md font-semibold uppercase text-on-surface">
              [ Draw Spatial Filter Area ]
            </span>
            <span className="font-mono-data text-[10px] text-outline uppercase">
              Coordinate Space (WGS84)
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-high flex items-center justify-center rounded-DEFAULT cursor-pointer"
            aria-label="Close draw area dialog"
          >
            ✕
          </button>
        </div>

        {/* Mode Toolbar */}
        <div className="px-space-md py-space-sm border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("box");
                setPolyVertices([]);
              }}
              className={
                mode === "box"
                  ? "px-space-sm py-1 border border-primary bg-primary-container text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
                  : "px-space-sm py-1 border border-outline-variant bg-surface-container-lowest text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
              }
            >
              [ Drag Box ]
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("polygon");
                setDragStart(null);
                setDragCurrent(null);
              }}
              className={
                mode === "polygon"
                  ? "px-space-sm py-1 border border-primary bg-primary-container text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
                  : "px-space-sm py-1 border border-outline-variant bg-surface-container-lowest text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
              }
            >
              [ Click Polygon ]
            </button>
            {mode === "polygon" && polyVertices.length >= 3 && (
              <button
                type="button"
                onClick={handleFinishPolygon}
                className="px-space-sm py-1 border border-primary bg-surface-container-lowest text-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer font-semibold"
              >
                [ Close ({polyVertices.length} pts) ]
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="px-space-sm py-1 border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-high text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
          >
            [ Clear Shape ]
          </button>
        </div>

        {/* Coordinate Schematic Draw Pad */}
        <div className="p-space-md flex flex-col gap-space-sm">
          <div className="text-label-sm text-secondary">
            {mode === "box"
              ? "Click and drag across the parcel coordinate grid to draw a bounding rectangle."
              : "Click to place 3+ polygon vertices on the parcel coordinate grid, then click Close."}
          </div>

          <div className="border border-outline-variant bg-surface-container-low rounded-DEFAULT overflow-hidden">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              className="w-full h-auto block cursor-crosshair select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            >
              {/* Grid lines */}
              {[0.25, 0.5, 0.75].map((frac) => (
                <g key={frac}>
                  <line
                    x1={PADDING + innerW * frac}
                    y1={PADDING}
                    x2={PADDING + innerW * frac}
                    y2={PADDING + innerH}
                    stroke="#d8dde4"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={PADDING}
                    y1={PADDING + innerH * frac}
                    x2={PADDING + innerW}
                    y2={PADDING + innerH * frac}
                    stroke="#d8dde4"
                    strokeDasharray="3 3"
                  />
                </g>
              ))}

              {/* Frame */}
              <rect
                x={PADDING}
                y={PADDING}
                width={innerW}
                height={innerH}
                fill="none"
                stroke="#cbd5e1"
              />

              {/* Parcels plotted in coordinate space */}
              {parcels.map((feat) => {
                const [cx, cy] = toSvg(
                  feat.properties.centroid_lng,
                  feat.properties.centroid_lat
                );
                const color = PARCEL_STATUS_META[feat.properties.status].color;
                return (
                  <circle
                    key={feat.id}
                    cx={cx}
                    cy={cy}
                    r={3.5}
                    fill={color}
                    fillOpacity={0.7}
                    stroke="#ffffff"
                    strokeWidth={0.8}
                  />
                );
              })}

              {/* Completed or Dragged Polygon */}
              {activePreviewPolygon && (
                <polygon
                  points={(activePreviewPolygon.coordinates[0] ?? [])
                    .map((pt) => toSvg(pt[0] ?? 0, pt[1] ?? 0).join(","))
                    .join(" ")}
                  fill="#2563eb"
                  fillOpacity={0.18}
                  stroke="#2563eb"
                  strokeWidth={2}
                />
              )}

              {/* In-progress Polygon vertices */}
              {polyVertices.length > 0 && (
                <>
                  <polyline
                    points={polyVertices
                      .map(([lng, lat]) => toSvg(lng, lat).join(","))
                      .join(" ")}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                  />
                  {polyVertices.map(([lng, lat], idx) => {
                    const [vx, vy] = toSvg(lng, lat);
                    return (
                      <circle
                        key={`${idx}-${lng}-${lat}`}
                        cx={vx}
                        cy={vy}
                        r={4}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth={1.2}
                      />
                    );
                  })}
                </>
              )}

              {/* Coordinate corner labels */}
              <text
                x={PADDING + 4}
                y={PADDING + 12}
                fontSize="9"
                fill="#64748b"
                fontFamily="monospace"
              >
                {maxLat.toFixed(3)}°N, {minLng.toFixed(3)}°E
              </text>
              <text
                x={PADDING + innerW - 4}
                y={PADDING + innerH - 4}
                textAnchor="end"
                fontSize="9"
                fill="#64748b"
                fontFamily="monospace"
              >
                {minLat.toFixed(3)}°N, {maxLng.toFixed(3)}°E
              </text>
            </svg>
          </div>

          {/* GeoJSON Polygon Preview / Manual Edit */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="drawn-area-geojson"
                className="font-mono-data text-label-sm uppercase text-outline"
              >
                GeoJSON Polygon (editable)
              </label>
              <button
                type="button"
                onClick={handleApplyGeoJsonText}
                className="font-mono-data text-[11px] text-primary hover:underline cursor-pointer"
              >
                [ Parse GeoJSON ]
              </button>
            </div>
            <textarea
              id="drawn-area-geojson"
              rows={3}
              value={geoJsonText}
              onChange={(e) => setGeoJsonText(e.target.value)}
              placeholder='{"type":"Polygon","coordinates":[[[90.40,23.82],[90.48,23.82],[90.48,23.88],[90.40,23.88],[90.40,23.82]]]}'
              className="w-full p-space-xs border border-outline-variant bg-surface-container-lowest font-mono-data text-[11px] text-on-surface rounded-DEFAULT focus:outline-none focus:border-primary"
            />
            {geoJsonError && (
              <span className="font-mono-data text-[11px] text-error">
                {geoJsonError}
              </span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-space-md py-space-sm border-t border-outline-variant bg-surface-container-low flex items-center justify-end gap-space-sm">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-space-md border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-high text-on-surface font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
          >
            [ Cancel ]
          </button>
          <button
            type="button"
            onClick={handleSaveAndApply}
            className="h-8 px-space-md bg-primary-container hover:bg-primary text-on-primary font-mono-data text-label-sm uppercase rounded-DEFAULT cursor-pointer"
          >
            [ Apply Drawn Area ]
          </button>
        </div>
      </div>
    </div>
  );
}
