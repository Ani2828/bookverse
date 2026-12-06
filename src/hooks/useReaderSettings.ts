"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LayoutMode, PaperTheme, ReadingMode } from "@/types/library";

export interface ReaderSettings {
  layout: LayoutMode;
  paper: PaperTheme;
  mode: ReadingMode;
  brightness: number; // 60..110 (%)
  pageMargin: number; // 0..48 (px)
  flipSound: boolean;
  soundVolume: number; // 0..1
  ambient: "off" | "rain" | "library";
  focusMode: boolean;
  reduceMotion: boolean | null; // null = follow the OS setting
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  layout: "double",
  paper: "cream",
  mode: "day",
  brightness: 100,
  pageMargin: 16,
  flipSound: true,
  soundVolume: 0.6,
  ambient: "off",
  focusMode: false,
  reduceMotion: null,
};

const KEY = "bookverse:reader-settings";
const UPDATED_EVENT = "bookverse:reader-settings-updated";

function readSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // Use defaults when storage is unavailable or contains invalid JSON.
  }
  return DEFAULT_SETTINGS;
}

export function useReaderSettings() {
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef(settings);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const apply = (next: ReaderSettings) => {
      settingsRef.current = next;
      setSettings(next);
    };
    // Read persisted settings after mount to avoid a hydration mismatch.
    /* eslint-disable react-hooks/set-state-in-effect */
    apply(readSettings());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */

    const onLocalUpdate = (event: Event) => {
      const next = (event as CustomEvent<ReaderSettings>).detail;
      if (next) apply(next);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY) apply(readSettings());
    };
    window.addEventListener(UPDATED_EVENT, onLocalUpdate);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(UPDATED_EVENT, onLocalUpdate);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((patch: Partial<ReaderSettings>) => {
    // Another mounted surface (dashboard, shelf or reader) may have changed a
    // different setting since this hook instance last rendered. Merge with the
    // persisted shared value so a color change cannot reset sound/margins/etc.
    let base = settingsRef.current;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) base = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // Fall back to this hook instance when storage is blocked or malformed.
    }
    const next = { ...base, ...patch };
    settingsRef.current = next;
    setSettings(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Keep the current session usable when persistent storage is blocked.
    }
    window.dispatchEvent(new CustomEvent<ReaderSettings>(UPDATED_EVENT, { detail: next }));
  }, []);

  /** True when animations should be skipped (user choice, else OS preference). */
  const prefersReducedMotion =
    settings.reduceMotion ??
    (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  return { settings, update, ready, prefersReducedMotion: Boolean(prefersReducedMotion) };
}

export const PAPER_COLORS: Record<PaperTheme, string> = {
  cream: "#f6ecd3",
  ivory: "#fbf7ea",
  white: "#ffffff",
};

/** Shared app chrome palette so the dashboard and bookshelf follow one mode. */
export function workspaceThemeVars(s: ReaderSettings): React.CSSProperties {
  const palette = {
    day: { bg: "#eee8dc", fg: "#30271d", surface: "#f8f5ee", border: "#d9cfbf", muted: "#70665b", accent: "#8a5a14" },
    sepia: { bg: "#e8d5b0", fg: "#3b2f1d", surface: "#f4e8d0", border: "#ccb68e", muted: "#755f42", accent: "#745019" },
    night: { bg: "#0f0e0c", fg: "#e7e0d2", surface: "#201e1b", border: "#39352f", muted: "#b6ad9d", accent: "#f4c35e" },
  }[s.mode];
  return {
    "--workspace-bg": palette.bg,
    "--workspace-fg": palette.fg,
    "--workspace-surface": palette.surface,
    "--workspace-border": palette.border,
    "--workspace-muted": palette.muted,
    "--workspace-accent": palette.accent,
    backgroundColor: palette.bg,
    color: palette.fg,
  } as React.CSSProperties;
}

/** CSS variables for the reader shell. Apply with style={readerThemeVars(settings)}. */
export function readerThemeVars(s: ReaderSettings): React.CSSProperties {
  const night = s.mode === "night";
  const sepia = s.mode === "sepia";
  return {
    "--paper": night ? "#2a2723" : sepia ? "#e8d5b0" : PAPER_COLORS[s.paper],
    "--ink": night ? "#e7e0d2" : sepia ? "#3b2f1d" : "#1f1a14",
    "--desk": night ? "#0f0e0c" : sepia ? "#3a2c1a" : "#2b1d12",
    "--page-margin": `${s.pageMargin}px`,
    "--reader-brightness": `${s.brightness}%`,
  } as React.CSSProperties;
}
