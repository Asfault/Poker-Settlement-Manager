"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useSharedStats } from "@/lib/db/useSharedStats";
import StatsView from "@/components/stats/StatsView";
import SharedFrame from "@/components/stats/SharedFrame";
import SeasonHeader from "@/components/stats/SeasonHeader";
import HallOfFame from "@/components/stats/HallOfFame";
import { useSeasonParam, withSeason } from "@/lib/useSeasonParam";

/**
 * Public read-only stats at pokeresh.com/<slug>.
 *
 * Shows the CURRENT SEASON only — everything below comes from
 * `useSharedStats`, which scopes the sessions before they get here. All-time
 * figures are the host's alone.
 *
 * This is a catch-all at the root, so it also receives mistyped URLs; those
 * get a plain not-found rather than a password prompt they could never
 * satisfy. Static routes like /host and /display take precedence.
 *
 * `?season=<id>` shows one past season instead — reached from the "See the
 * full … results" link on the previous winner's card. Same page, one
 * season, never all-time.
 */
export default function SharedStatsPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const season = useSeasonParam();
  const shared = useSharedStats(slug, season);
  const past = shared.pastSeasonId;

  return (
    <SharedFrame state={shared.state} onUnlock={shared.unlock}>
      <header className="mb-5">
        <p className="text-gold-400 font-bold">Pokeresh</p>
        {past && (
          <Link
            href={`/${slug}`}
            className="text-white/40 hover:text-white text-sm inline-flex items-center min-h-[44px]"
          >
            ← Back to {shared.currentSeasonLabel}
          </Link>
        )}
      </header>

      {shared.seasonResult && shared.season && (
        <SeasonHeader
          result={shared.seasonResult}
          label={shared.seasonLabel}
          note={shared.seasonNote}
          isCurrent={shared.isCurrentSeason}
          welcome
        />
      )}

      {/* Sits above the stats: in the first week of a season there's little
          else to show, and an empty page reads as broken. */}
      {!past && (
        <HallOfFame
          entries={shared.hallOfFame}
          resultsHref={(id) => withSeason(`/${slug}`, id)}
        />
      )}

      {/* One layout, whether or not the season has started. With no games,
          StatsView draws the same page from the roster with every figure at
          zero — rather than a different, smaller page. */}
      <StatsView
        sessions={shared.sessions}
        playerHref={(id) => withSeason(`/${slug}/player/${id}`, past)}
        // The roster pads an empty CURRENT season with zero rows. A past
        // season shows only the people who actually played it.
        roster={past ? undefined : shared.roster}
        attendance="wholeScope"
      />

      {shared.sessions.length > 0 && (
        <div className="mt-8 pt-6 border-t border-white/5">
          <Link
            href={withSeason(`/${slug}/games`, past)}
            className="flex items-center justify-between gap-3 min-h-[56px] px-4 rounded-2xl border border-white/10 hover:border-white/25 transition-colors"
          >
            <span>
              <span className="block font-semibold">View game history</span>
              <span className="block text-white/40 text-xs">
                All {shared.sessions.length} nights{" "}
                {past ? `of ${shared.seasonLabel}` : "this season"}
              </span>
            </span>
            <span className="text-white/25 shrink-0">→</span>
          </Link>
        </div>
      )}
    </SharedFrame>
  );
}
