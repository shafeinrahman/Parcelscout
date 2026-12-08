"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthUser } from "@/types/parcel";

export type BasemapMode = "street" | "satellite";

interface TopBarProps {
  user: AuthUser;
  basemap: BasemapMode;
  onBasemapChange: (mode: BasemapMode) => void;
}

export function TopBar({ user, basemap, onBasemapChange }: TopBarProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  function handleToggleTheme() {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("parcelscout_theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <header className="h-14 bg-surface-container-lowest border-b border-outline-variant px-margin flex items-center justify-between gap-space-lg shrink-0 z-30 select-none">
      {/* Left: Brand & Basemap Switcher */}
      <div className="flex items-center gap-space-lg min-w-0">
        <div className="flex items-center gap-space-sm shrink-0 border border-outline-variant px-space-md py-1 bg-surface-container-low rounded-DEFAULT">
          <span className="font-mono-data text-mono-data font-semibold tracking-tight text-on-surface">
            [ParcelScout]
          </span>
          <span className="text-label-sm uppercase text-on-surface-variant">
            GIS
          </span>
        </div>

        {/* Basemap Segmented Control */}
        <div
          className="flex items-center border border-outline-variant rounded-DEFAULT bg-surface-container-low p-0.5"
          role="group"
          aria-label="Basemap switcher"
        >
          <button
            type="button"
            onClick={() => onBasemapChange("street")}
            aria-pressed={basemap === "street"}
            className={
              basemap === "street"
                ? "px-space-md py-1 text-label-sm uppercase bg-surface-container-lowest text-on-surface border border-outline-variant rounded-DEFAULT font-semibold cursor-pointer"
                : "px-space-md py-1 text-label-sm uppercase text-on-surface-variant hover:text-on-surface border border-transparent rounded-DEFAULT cursor-pointer"
            }
          >
            Street
          </button>
          <button
            type="button"
            onClick={() => onBasemapChange("satellite")}
            aria-pressed={basemap === "satellite"}
            className={
              basemap === "satellite"
                ? "px-space-md py-1 text-label-sm uppercase bg-surface-container-lowest text-on-surface border border-outline-variant rounded-DEFAULT font-semibold cursor-pointer"
                : "px-space-md py-1 text-label-sm uppercase text-on-surface-variant hover:text-on-surface border border-transparent rounded-DEFAULT cursor-pointer"
            }
          >
            Satellite
          </button>
        </div>
      </div>

      {/* Right: Dark Mode Toggle, User Identity & Logout */}
      <div className="flex items-center gap-space-sm shrink-0">
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-pressed={isDark}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="h-8 px-space-sm border border-outline-variant bg-surface-container-lowest text-on-surface font-mono-data text-label-sm uppercase hover:bg-surface-container-low rounded-DEFAULT flex items-center gap-1.5 cursor-pointer"
        >
          {isDark ? (
            <svg
              className="w-3.5 h-3.5 text-on-surface-variant"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg
              className="w-3.5 h-3.5 text-on-surface-variant"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
          <span>{isDark ? "[ Light ]" : "[ Dark ]"}</span>
        </button>

        <div className="flex items-center gap-space-sm px-space-sm py-1 border border-outline-variant bg-surface-container-low rounded-DEFAULT">
          <span className="text-body-sm font-medium text-on-surface truncate max-w-[180px]">
            {user.full_name}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="h-8 px-space-md border border-outline-variant bg-surface-container-lowest text-on-surface text-label-md hover:bg-surface-container-low rounded-DEFAULT flex items-center gap-space-xs cursor-pointer disabled:opacity-60"
        >
          <svg
            className="w-3.5 h-3.5 text-on-surface-variant"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>{loggingOut ? "[ Logging out... ]" : "[ Logout ]"}</span>
        </button>
      </div>
    </header>
  );
}
