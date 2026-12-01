"use client";

import { useSearchParams } from "next/navigation";

/**
 * `?season=2026-autumn` on the shared pages — which past season to show.
 *
 * Must be useSearchParams, not a one-off read of window.location: the
 * "See the full … results" and "← Back to …" links are client-side
 * navigations to the SAME page with a different query, so the page never
 * remounts. A value read once on mount went stale and the page only changed
 * on a manual reload (December 2026).
 *
 * useSearchParams needs a Suspense boundary above it; that's
 * app/[slug]/layout.tsx, which covers every shared page.
 *
 * Validation happens in useSharedStats — an unknown or current season id
 * just falls back to the current season.
 */
export function useSeasonParam(): string | null {
  const params = useSearchParams();
  return params?.get("season") ?? null;
}

/** Carry the season through links on the shared pages. */
export function withSeason(path: string, season: string | null): string {
  return season ? `${path}?season=${encodeURIComponent(season)}` : path;
}
