"use client";

import type { HallOfFameEntry } from "@/lib/stats/season";
import { SEASON_ACCENT } from "@/lib/stats/season";
import Link from "next/link";
import { formatINR } from "@/lib/format";
import Card from "@/components/Card";
import PlayerAvatar from "@/components/host/PlayerAvatar";

/**
 * The previous season's winner, with a way into that season's results.
 *
 * Was a full hall of fame; cut to the one most recent season (December
 * 2026) because with only a couple of seasons played a "hall" looked thin.
 * `entries` is still the whole list, newest first, so going back to a hall
 * is just dropping the slice.
 *
 * Sits high on the shared page rather than at the bottom: in the first week
 * of a season there's almost nothing else to show, and an empty page reads
 * as broken. This is what fills it — and the results link is the one thing
 * on day one worth tapping.
 *
 * A season with no champion still appears — a thin season recorded honestly
 * is more interesting than a gap.
 */
export default function HallOfFame({
  entries: all,
  resultsHref,
}: {
  entries: HallOfFameEntry[];
  /** Where that season's full results live. Omitted = no link. */
  resultsHref?: (seasonId: string) => string;
}) {
  if (all.length === 0) return null;
  const entries = all.slice(0, 1);

  return (
    <>
      <h2 className="text-sm uppercase tracking-wide text-white/50 mb-2">
        Previous season winner
      </h2>
      <div className="flex flex-col gap-2 mb-5">
        {entries.map((e) => {
          const accent = SEASON_ACCENT[e.season.name];
          return (
            <Card key={e.season.id} className="p-4">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="w-1 self-stretch rounded-full shrink-0"
                  style={{ background: accent }}
                />

                {e.winner ? (
                  <>
                    <PlayerAvatar
                      name={e.winner.name}
                      photoUrl={e.winner.photoUrl}
                      size={40}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">
                        {e.winner.name}
                        {e.tied.map((t) => `, ${t.name}`).join("")}
                      </div>
                      <div className="text-white/40 text-xs truncate">
                        {e.label} · {e.gameCount} night
                        {e.gameCount === 1 ? "" : "s"}
                      </div>
                    </div>
                    <span className="text-win font-bold tabular-nums shrink-0">
                      +{formatINR(e.winner.profit)}
                    </span>
                  </>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate text-white/70">
                      {e.label}
                    </div>
                    <div className="text-white/40 text-xs">
                      {e.noEligiblePlayers
                        ? "No champion — not enough attendance"
                        : "No champion"}
                      {" · "}
                      {e.gameCount} night{e.gameCount === 1 ? "" : "s"}
                    </div>
                  </div>
                )}
              </div>

              {e.note && (
                <p className="text-white/45 text-xs mt-2.5 pl-4">{e.note}</p>
              )}

              {resultsHref && (
                <Link
                  href={resultsHref(e.season.id)}
                  className="flex items-center justify-between gap-3 mt-3 pt-3 min-h-[44px] border-t border-white/5 text-sm"
                >
                  <span className="text-white/70">
                    See the full {e.label} results
                  </span>
                  <span className="text-white/25 shrink-0">→</span>
                </Link>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
