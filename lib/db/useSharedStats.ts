"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SessionSummary } from "@/lib/db/stats";
import {
  RosterEntry,
  fetchSharedStats,
  forgetSharePassword,
  rememberSharePassword,
  savedSharePassword,
  sharedSlugExists,
} from "@/lib/db/shared-stats";
import {
  HallOfFameEntry,
  Season,
  SeasonMeta,
  SeasonResult,
  buildHallOfFame,
  computeSeasonResult,
  seasonLabel,
  seasonOf,
  seasonToShow,
  seasonsWithGames,
  sessionsInSeason,
} from "@/lib/stats/season";

/**
 * Everything the public shared pages need: the password gate, and the
 * season scoping.
 *
 * Both live here on purpose. The scoping is a privacy guarantee — the
 * shared link shows the current season and nothing else — and a guarantee
 * that depends on four separate pages each remembering to filter is not a
 * guarantee. Pages get `sessions` already scoped and never see the rest.
 *
 * `pastSeasonId` (from `?season=`) swaps the scope to one completed season
 * — still exactly one season, never all-time, so nothing here lets anyone
 * add seasons together. Anything that isn't a past season with games falls
 * back to the current one.
 */

export type SharedState = "checking" | "missing" | "locked" | "ready";

export interface SharedStats {
  state: SharedState;
  /** Season-scoped. The only session list a shared page should render. */
  sessions: SessionSummary[];
  season: Season | null;
  seasonLabel: string;
  seasonNote: string | null;
  seasonResult: SeasonResult | null;
  /** False when showing a past season via `?season=`. */
  isCurrentSeason: boolean;
  /** The past season being shown, or null for the current one. */
  pastSeasonId: string | null;
  /** "Winter 2026–27" — for the way back from a past season. */
  currentSeasonLabel: string;
  hallOfFame: HallOfFameEntry[];
  /** Active players, so a season with no games yet still shows a table. */
  roster: RosterEntry[];
  /** True once seasons are switched on but no games have been played yet. */
  awaitingFirstGame: boolean;
  unlock: (password: string) => Promise<boolean>;
}

export function useSharedStats(
  slug: string,
  pastSeasonId: string | null = null,
): SharedStats {
  const [state, setState] = useState<SharedState>("checking");
  const [all, setAll] = useState<SessionSummary[]>([]);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [startFrom, setStartFrom] = useState<number | null>(null);
  const [meta, setMeta] = useState<SeasonMeta[]>([]);
  const [exclusions, setExclusions] = useState<
    { seasonId: string; playerId: string }[]
  >([]);

  const apply = useCallback(
    async (password: string): Promise<boolean> => {
      const result = await fetchSharedStats(slug, password);
      if (!result.ok) return false;
      setAll(result.sessions);
      setRoster(result.roster);
      setStartFrom(result.seasonsStartFrom);
      setMeta(result.seasonMeta);
      setExclusions(result.seasonExclusions);
      setState("ready");
      return true;
    },
    [slug],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const found = await sharedSlugExists(slug);
      if (!active) return;
      if (!found) {
        setState("missing");
        return;
      }
      // Returning viewer — try the stored password. It fails silently if
      // the host has rotated it since.
      const pw = savedSharePassword(slug);
      if (pw) {
        try {
          if (await apply(pw)) return;
          forgetSharePassword(slug);
        } catch {
          forgetSharePassword(slug);
        }
      }
      if (active) setState("locked");
    })();
    return () => {
      active = false;
    };
  }, [slug, apply]);

  const scoped = useMemo(() => {
    const now = Date.now();
    const current = seasonToShow(all, startFrom, now);
    const past = pastSeasonId
      ? seasonsWithGames(all, startFrom).find(
          (s) => s.id === pastSeasonId && s.startsAt < seasonOf(now).startsAt,
        )
      : undefined;
    const showing = past ? { season: past, isCurrent: false } : current;
    if (!showing) {
      return {
        sessions: [] as SessionSummary[],
        season: null,
        result: null,
        isCurrent: true,
        label: "",
        note: null as string | null,
      };
    }
    const m = meta.find((x) => x.seasonId === showing.season.id);
    const seasonSessions = sessionsInSeason(all, showing.season, startFrom);
    return {
      sessions: seasonSessions,
      season: showing.season,
      result: computeSeasonResult(showing.season, seasonSessions, {
        excludedPlayerIds: exclusions
          .filter((e) => e.seasonId === showing.season.id)
          .map((e) => e.playerId),
        noWinner: m?.noWinner,
      }),
      isCurrent: showing.isCurrent,
      label: seasonLabel(showing.season, m?.customName),
      note: m?.note ?? null,
    };
  }, [all, startFrom, meta, exclusions, pastSeasonId]);

  const currentSeason = seasonOf(Date.now());
  const currentSeasonLabel = seasonLabel(
    currentSeason,
    meta.find((m) => m.seasonId === currentSeason.id)?.customName,
  );

  // Always excludes the CURRENT season, whichever one is being viewed.
  const hallOfFame = useMemo(
    () => buildHallOfFame(all, startFrom, meta, exclusions, currentSeason.id),
    [all, startFrom, meta, exclusions, currentSeason.id],
  );

  return {
    state,
    sessions: scoped.sessions,
    season: scoped.season,
    seasonLabel: scoped.label,
    seasonNote: scoped.note,
    seasonResult: scoped.result,
    isCurrentSeason: scoped.isCurrent,
    pastSeasonId: scoped.isCurrent ? null : scoped.season?.id ?? null,
    currentSeasonLabel,
    hallOfFame,
    roster,
    awaitingFirstGame: state === "ready" && scoped.sessions.length === 0,
    unlock: async (password: string) => {
      const ok = await apply(password);
      if (ok) rememberSharePassword(slug, password);
      return ok;
    },
  };
}
