"use client";

import { useState } from "react";

/**
 * `?season=2026-autumn` on the shared pages — which past season to show.
 *
 * Read from window.location rather than useSearchParams: these pages are
 * client components and useSearchParams would need a Suspense boundary on
 * each. Every shared page renders "Loading…" until the password check
 * finishes, so reading it on the client only can't cause a hydration
 * mismatch.
 *
 * Validation happens in useSharedStats — an unknown or current season id
 * just falls back to the current season.
 */
export function useSeasonParam(): string | null {
  const [season] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("season");
  });
  return season;
}

/** Carry the season through links on the shared pages. */
export function withSeason(path: string, season: string | null): string {
  return season ? `${path}?season=${encodeURIComponent(season)}` : path;
}
