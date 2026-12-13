import type { Card, ChampionIcon } from "./content";
import type { Derived, LifetimeRow } from "./derive";

/**
 * Champion cards — a filler category that celebrates last season's winner.
 *
 * Unlike the rest of the filler pool these run on a clock, not a random gap:
 * one every 90 minutes from the first buy-in, random order, never the same
 * card twice in a session. The second scheduled card is the leader card when
 * someone clearly leads the current season. A night ends at 6am, so a game
 * that runs past midnight is still one night, and nothing fires after 6.
 *
 * Pure module — type-only imports — so __tests__/champion.test.mjs can load
 * it directly instead of mirroring it.
 */

/** One card every 90 minutes from the first buy-in. */
export const CHAMPION_EVERY_MS = 90 * 60 * 1000;
/**
 * How long a card owns the screen. Avatar in by 0.8s, text by 1.3s, a 10s
 * hold, faded out by 12s. The keyframes in globals.css (`champ*`) carry the
 * same timeline as percentages of this.
 */
export const CHAMPION_MS = 12000;
/** Which scheduled card becomes the leader card, when there's a leader. */
export const LEADER_SLOT = 2;
const NIGHT_ENDS_HOUR = 6;

/**
 * Pronouns aren't stored anywhere. Set them at each season changeover along
 * with the cards (checklist in CLAUDE.md).
 */
const PRONOUN = { he: "he", his: "his", He: "He", His: "His" };

interface Template {
  id: string;
  icon: ChampionIcon;
  eyebrow: string;
  headline: string;
  sub: string;
  /** Sub in normal case rather than tracked capitals. */
  plainSub?: boolean;
}

/**
 * The cards. Tokens: {champion} {season} (season won, "Autumn 2026")
 * {title} ("Autumn 2026 Champion") {current} (season in progress)
 * {he} {his} {He} {His}. Keep 9–12 so a long night never repeats.
 */
export const CHAMPION_TEMPLATES: Template[] = [
  { id: "royalty", icon: "crown", eyebrow: "A friendly reminder", headline: "You are playing in the presence of royalty.", sub: "{champion} · {title}" },
  { id: "dinner", icon: "dinner", eyebrow: "Dinner is served", headline: "While you pay for dinner, {he} enjoys the fruits of victory.", sub: "Long live the champion" },
  { id: "etiquette", icon: "trophy", eyebrow: "Etiquette", headline: "Have you congratulated the {title} today?", sub: "Well, do it again.", plainSub: true },
  { id: "challengers", icon: "chart", eyebrow: "The {current} season", headline: "Many challengers. One champion. Several excuses.", sub: "{champion} · {title}" },
  { id: "perspective", icon: "crown", eyebrow: "Perspective", headline: "Your losses are temporary. {His} glory is slightly less temporary.", sub: "{season} Champion" },
  { id: "report", icon: "star", eyebrow: "Season report", headline: "13 weeks of glory. 0 weeks of humility.", sub: "{champion}" },
  { id: "polished", icon: "trophy", eyebrow: "Meanwhile", headline: "Somewhere, a trophy is being polished. Not yours.", sub: "{season} Champion" },
  { id: "strategy", icon: "crown", eyebrow: "Strategy note", headline: "{He} doesn’t fold. {He} graciously declines.", sub: "{champion} · {title}" },
  { id: "history", icon: "star", eyebrow: "Historical record", headline: "History is written by the winners. This one wrote {season}.", sub: "{champion}" },
];

const LEADER: Template = { id: "leader", icon: "chart", eyebrow: "Live from the {current} season", headline: "{leader} leads the race.", sub: "The champion has noticed." };
const LEADER_AGAIN: Template = { id: "leader", icon: "chart", eyebrow: "Live from the {current} season", headline: "{leader} leads the race. Again.", sub: "Some people just don’t share." };

export interface ChampionContext {
  champion: LifetimeRow;
  tokens: Record<string, string>;
}

/**
 * Who the champion is and the words the cards need. Null when there's no
 * single champion (seasons off, none finished, shared title, no winner) —
 * then there are no champion cards at all.
 */
export function championContext(
  d: Pick<Derived, "lastSeason" | "season">,
): ChampionContext | null {
  const last = d.lastSeason;
  if (!last?.championId) return null;
  const champion = last.standings.find((r) => r.playerId === last.championId);
  if (!champion) return null;
  // "Winter 2026", not the year-spanning "Winter 2026–27" the label carries.
  const current = `${d.season.word} ${new Date(d.season.startsAt).getFullYear()}`;
  return {
    champion,
    tokens: {
      champion: champion.name,
      season: last.label,
      title: `${last.label} Champion`,
      current,
      ...PRONOUN,
    },
  };
}

export function fillTokens(text: string, tokens: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => tokens[k] ?? m);
}

function toCard(t: Template, ctx: ChampionContext, tokens = ctx.tokens): Card {
  return {
    id: `champion-${t.id}`,
    kind: "champion",
    icon: t.icon,
    eyebrow: fillTokens(t.eyebrow, tokens),
    title: fillTokens(t.headline, tokens),
    subtitle: fillTokens(t.sub, tokens),
    plainSubtitle: t.plainSub,
    artUrl: ctx.champion.characterUrl,
    photoUrl: ctx.champion.photoUrl,
    tone: "gold",
    // Not drawn as text — names the initials fallback when there's no photo.
    body: ctx.champion.name,
  };
}

export function championCards(ctx: ChampionContext): Card[] {
  return CHAMPION_TEMPLATES.map((t) => toCard(t, ctx));
}

/**
 * Top of the current season table, but only a clear leader: in profit and
 * strictly ahead of second. Same rule as the idle board's hero (`leaderOf`
 * in SeasonBoard.tsx), so the card never names someone the board doesn't.
 */
export function seasonLeader(standings: LifetimeRow[]): LifetimeRow | null {
  const [first, second] = [...standings].sort(
    (a, b) => b.totalProfitLoss - a.totalProfitLoss,
  );
  if (!first || first.totalProfitLoss <= 0) return null;
  if (second && second.totalProfitLoss >= first.totalProfitLoss) return null;
  return first;
}

export function leaderCard(
  d: Pick<Derived, "season">,
  ctx: ChampionContext,
): Card | null {
  const leader = seasonLeader(d.season.standings);
  if (!leader) return null;
  const again = leader.playerId === ctx.champion.playerId;
  return toCard(again ? LEADER_AGAIN : LEADER, ctx, {
    ...ctx.tokens,
    leader: leader.name,
  });
}

export function firstBuyInOf(live: NonNullable<Derived["live"]>): number | null {
  return live.rows.reduce<number | null>((earliest, r) => {
    const first = r.buyIns[0]?.at;
    if (first === undefined) return earliest;
    return earliest === null || first < earliest ? first : earliest;
  }, null);
}

/** The 6am that ends the night the first buy-in belongs to (device local time). */
export function nightEndsAt(firstBuyInAt: number): number {
  const end = new Date(firstBuyInAt);
  end.setHours(NIGHT_ENDS_HOUR, 0, 0, 0);
  if (end.getTime() <= firstBuyInAt) end.setDate(end.getDate() + 1);
  return end.getTime();
}

/** How many scheduled slots have come due by `now`. Stops counting at 6am. */
export function slotsDue(firstBuyInAt: number, now: number): number {
  const end = nightEndsAt(firstBuyInAt);
  let n = 0;
  for (let k = 1; ; k += 1) {
    const at = firstBuyInAt + k * CHAMPION_EVERY_MS;
    if (at > now || at >= end) break;
    n = k;
  }
  return n;
}

/**
 * The card for scheduled slot `slot` (1-based). Slot 2 is the leader card
 * when there's a clear leader; otherwise, and for every other slot, a random
 * card not yet shown this session. Null once they've all been used.
 */
export function pickScheduled(
  slot: number,
  used: Set<string>,
  ctx: ChampionContext,
  d: Pick<Derived, "season">,
  random: () => number = Math.random,
): Card | null {
  if (slot === LEADER_SLOT) {
    const lead = leaderCard(d, ctx);
    if (lead) return lead;
  }
  const left = championCards(ctx).filter((c) => !used.has(c.id));
  if (left.length === 0) return null;
  return left[Math.floor(random() * left.length)];
}

/**
 * The C key: a card right now. Prefers one not yet shown tonight; once
 * they're all used it takes any, because the host pressed it on purpose.
 */
export function pickOnDemand(
  used: Set<string>,
  ctx: ChampionContext,
  random: () => number = Math.random,
): Card {
  const all = championCards(ctx);
  const left = all.filter((c) => !used.has(c.id));
  const pool = left.length ? left : all;
  return pool[Math.floor(random() * pool.length)];
}
