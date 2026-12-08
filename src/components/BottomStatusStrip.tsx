"use client";

interface BottomStatusStripProps {
  parcelCount: number;
  loading: boolean;
  truncated: boolean;
  activeFilterCount: number;
  cursorCoords: { lng: number; lat: number } | null;
  selectedApn?: string | null;
}

export function BottomStatusStrip({
  parcelCount,
  loading,
  truncated,
  activeFilterCount,
  cursorCoords,
  selectedApn,
}: BottomStatusStripProps) {
  return (
    <footer className="h-7 bg-surface-container-low border-t border-outline-variant px-space-md flex items-center justify-between shrink-0 font-mono-data text-mono-data text-on-surface z-30 select-none">
      {/* Left: Result Count, Active Filters, Truncation Notice */}
      <div className="flex items-center gap-space-md min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={
              loading
                ? "w-2 h-2 rounded-full bg-outline animate-pulse inline-block"
                : "w-2 h-2 rounded-full bg-primary inline-block"
            }
          />
          <span>
            {loading ? (
              "Loading parcels..."
            ) : (
              <>

              </>
            )}
          </span>
        </div>

        <span className="text-outline">|</span>

        <span className="text-on-surface-variant">
          Filters: <strong>{activeFilterCount}</strong> active
        </span>

        {selectedApn && (
          <>
            <span className="text-outline">|</span>
            <span className="text-on-surface">
              Selected: <strong>{selectedApn}</strong>
            </span>
          </>
        )}

        {truncated && (
          <>
            <span className="text-outline">|</span>
            <span className="text-on-error-container bg-error-container border border-error px-1.5 py-0 text-[11px] rounded-DEFAULT truncate">
              Showing first 5,000, zoom in or narrow filters
            </span>
          </>
        )}
      </div>

      {/* Right: Cursor Coordinates */}
      <div className="flex items-center gap-space-sm text-outline shrink-0">
        {cursorCoords ? (
          <span className="text-on-surface">
            Lat: {cursorCoords.lat.toFixed(4)}°, Lon:{" "}
            {cursorCoords.lng.toFixed(4)}°
          </span>
        ) : (
          <span>Lat: --, Lon: --</span>
        )}
      </div>
    </footer>
  );
}
