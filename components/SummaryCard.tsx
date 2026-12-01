"use client";

import { forwardRef, type CSSProperties } from "react";
import type { PlayerResult, Settlement } from "@/lib/types";
import { buyInChain, formatINR } from "@/lib/format";
import { seasonOf } from "@/lib/stats/season";

interface SummaryCardProps {
  startedAt: number;
  results: PlayerResult[];
  settlements: Settlement[];
  totalPot: number;
  /**
   * One line under the settlements heading, e.g. "Includes house fees,
   * Biryani and Drinks". Built by the caller so it degrades by count rather
   * than growing a paragraph. Omitted when nothing but poker is in play.
   */
  inclusionNote?: string | null;
  /**
   * Individual buy-in amounts per player id, oldest first. Rendered as a
   * compact chain beneath the total, inside the vertical space the buy-ins
   * cell already had — so the layout is unchanged. Omitted entirely for
   * anyone with a single buy-in, where it'd just repeat the total.
   */
  buyInsByPlayer?: Record<string, number[]>;
  /**
   * Whoever won the PREVIOUS completed season, marked with a badge under
   * their name until a new champion is crowned. Omitted by the public app,
   * whose games aren't part of any season.
   */
  championPlayerId?: string | null;
  /** The season they won, e.g. "AUTUMN 26". Rendered as "AUTUMN 26 CHAMP". */
  championLabel?: string | null;
  /**
   * Host games only. Turns on the seasonal theme and the season tab. The
   * public app's games belong to no season, so they always get the
   * original green card (December 2026).
   */
  seasonal?: boolean;
  /** Unused — kept for API compatibility. */
  biggestWinner?: PlayerResult | null;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;
const GOLD = "#ffd95a";
/**
 * Seasonal look. Everything that changes per theme lives here; the layout,
 * the numbers and the win/loss colours never do. Money stays gold in all.
 *
 * FELT is the original casino green, used for every season without a theme
 * of its own. WINTER matches the Winter TV table and nameplate the host
 * made (December 2026): deep garden green, gold trim, flower vines beside
 * the section titles, filter coffee in place of the top-left chips, and a
 * cream-and-gold "WINTER SEASON" tab. A misty blue-and-silver version came
 * first and was dropped — Bengaluru's winter is the garden city in bloom,
 * not frost.
 *
 * Picked from the date the game STARTED, like the date line, so a Winter
 * night gets the Winter card automatically. Host games only (`seasonal`):
 * public-mode games belong to no season and always get FELT. Other seasons
 * are undecided and fall back to FELT too.
 */
interface CardTheme {
  panel: string;
  panelDark: string;
  line: string;
  innerBorder: string;
  background: string;
  /** Extra overlay on top of the background, or null. */
  mist: string | null;
  sectionTitle: string;
  header: string;
  winnerBanner: string;
  potPanel: string;
  /** The date line under GAME SUMMARY. */
  dateColor: string;
  watermark: string;
  corner: "chips" | "coffee";
  /**
   * The label on the silver tab across the top of the title box, or null
   * for no tab. Only seasonal themes have one.
   */
  tab: string | null;
  /** Flower vines either side of the section titles. */
  vines: boolean;
}

const FELT: CardTheme = {
  panel: "rgba(0, 28, 20, 0.78)",
  panelDark: "rgba(2, 14, 13, 0.92)",
  line: "rgba(255, 217, 90, 0.38)",
  innerBorder: "rgba(255, 217, 90, 0.28)",
  background:
    "radial-gradient(circle at 50% -12%, rgba(33, 138, 92, 0.45), transparent 34%), radial-gradient(circle at 50% 110%, rgba(8, 63, 47, 0.8), transparent 36%), linear-gradient(180deg, #093b2b 0%, #03251d 45%, #001711 100%)",
  mist: null,
  sectionTitle:
    "linear-gradient(180deg, rgba(12, 96, 62, 0.98), rgba(2, 52, 39, 0.98))",
  header:
    "linear-gradient(180deg, rgba(4, 58, 41, 0.82), rgba(1, 36, 29, 0.82))",
  winnerBanner:
    "linear-gradient(90deg, rgba(0, 33, 27, 0.92), rgba(9, 74, 50, 0.82), rgba(0, 33, 27, 0.92))",
  potPanel:
    "linear-gradient(135deg, rgba(2, 45, 33, 0.95), rgba(8, 32, 43, 0.96), rgba(43, 20, 56, 0.9))",
  dateColor: GOLD,
  watermark: "rgba(255, 217, 90, 0.7)",
  corner: "chips",
  tab: null,
  vines: false,
};

const WINTER: CardTheme = {
  panel: "rgba(3, 30, 25, 0.8)",
  panelDark: "rgba(1, 14, 12, 0.92)",
  line: "rgba(255, 217, 90, 0.42)",
  innerBorder: "rgba(255, 217, 90, 0.3)",
  background:
    "radial-gradient(ellipse 90% 24% at 50% 0%, rgba(255, 214, 150, 0.16), transparent 70%), radial-gradient(circle at 50% 112%, rgba(6, 58, 50, 0.85), transparent 40%), linear-gradient(180deg, #0c4438 0%, #052b25 45%, #021814 100%)",
  mist: null,
  sectionTitle:
    "linear-gradient(180deg, rgba(20, 104, 80, 0.98), rgba(4, 56, 46, 0.98))",
  header:
    "linear-gradient(180deg, rgba(8, 66, 54, 0.84), rgba(2, 38, 32, 0.84))",
  winnerBanner:
    "linear-gradient(90deg, rgba(1, 34, 29, 0.92), rgba(12, 82, 64, 0.84), rgba(1, 34, 29, 0.92))",
  potPanel:
    "linear-gradient(135deg, rgba(4, 50, 42, 0.95), rgba(6, 36, 34, 0.96), rgba(46, 26, 58, 0.9))",
  dateColor: "#f3e3bd",
  watermark: "rgba(255, 217, 90, 0.7)",
  corner: "coffee",
  tab: "WINTER SEASON",
  vines: true,
};

function themeFor(startedAt: number): CardTheme {
  return seasonOf(startedAt).name === "winter" ? WINTER : FELT;
}

const WHITE = "#fffaf0";
const MUTED = "rgba(255, 250, 240, 0.78)";
const GREEN = "#5cf16f";
const RED = "#ff5f65";

const AVATAR_PALETTE = [
  "#2f80ed",
  "#d92d35",
  "#27ae60",
  "#8e44ad",
  "#e67e22",
  "#2bb6a8",
  "#1f8fe5",
  "#b96b2c",
  "#7c5cff",
  "#e84393",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function signedINR(amount: number): string {
  if (amount > 0) return `+${formatINR(amount)}`;
  if (amount < 0) return formatINR(amount);
  return formatINR(0);
}

/**
 * "SAT, 3 OCT 2026" — the date the game STARTED, so a night that runs past
 * midnight is still dated the night it was played. Formatted in the
 * exporting device's timezone.
 */
function sessionDate(ms: number): string {
  const d = new Date(ms);
  const weekday = d.toLocaleDateString("en-IN", { weekday: "short" });
  const month = d.toLocaleDateString("en-IN", { month: "short" });
  return `${weekday}, ${d.getDate()} ${month} ${d.getFullYear()}`.toUpperCase();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function SectionTitle({
  children,
  theme,
}: {
  children: string;
  theme: CardTheme;
}) {
  return (
    <div
      style={{
        alignSelf: "center",
        justifySelf: "center",
        minWidth: 265,
        height: 48,
        padding: "0 28px",
        borderRadius: 18,
        border: `2px solid ${theme.line}`,
        background: theme.sectionTitle,
        boxShadow:
          "0 8px 18px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
        color: WHITE,
        fontSize: 31,
        fontWeight: 900,
        letterSpacing: "0",
        lineHeight: "44px",
        textAlign: "center",
        textShadow: "0 3px 0 rgba(0, 0, 0, 0.45)",
        zIndex: 2,
        position: "relative",
        whiteSpace: "nowrap",
      }}
    >
      {theme.vines && <HVine side="left" />}
      {children}
      {theme.vines && <HVine side="right" />}
    </div>
  );
}

function ChipStack({
  left,
  right,
  top,
  bottom,
  scale = 1,
}: {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  scale?: number;
}) {
  const chip = (
    color: string,
    x: number,
    y: number,
    size: number,
    layers: number,
  ) => (
    <div
      style={{
        position: "absolute",
        left: x * scale,
        top: y * scale,
        width: size * scale,
        height: size * scale,
      }}
    >
      {Array.from({ length: layers }).map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 0,
            top: i * 9 * scale,
            width: size * scale,
            height: size * 0.42 * scale,
            borderRadius: "50%",
            background: `linear-gradient(90deg, ${color}, #ffffff 18%, ${color} 34%, ${color} 66%, #ffffff 82%, ${color})`,
            border: `${2 * scale}px solid rgba(255, 255, 255, 0.45)`,
            boxShadow: "0 5px 9px rgba(0, 0, 0, 0.35)",
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        left,
        right,
        top,
        bottom,
        width: 205 * scale,
        height: 160 * scale,
        pointerEvents: "none",
        zIndex: 1,
      }}
    >
      {chip("#1f9d55", 0, 28, 68, 7)}
      {chip("#d73535", 70, 0, 74, 6)}
      {chip("#2676c9", 128, 42, 76, 7)}
    </div>
  );
}

/**
 * Winter's top-left corner: a steel filter coffee tumbler in its davara,
 * froth spilling over the rim. Inline SVG like the chips it replaces, so
 * html-to-image rasterises it cleanly.
 */
function FilterCoffee({
  left,
  top,
  scale = 1,
}: {
  left: number;
  top: number;
  scale?: number;
}) {
  return (
    <svg
      width={176 * scale}
      height={196 * scale}
      viewBox="0 0 176 196"
      style={{
        position: "absolute",
        left,
        top,
        zIndex: 3,
        filter: "drop-shadow(0 10px 12px rgba(0,0,0,0.5))",
      }}
    >
      <defs>
        <linearGradient id="fcSteel" x1="0" x2="1">
          <stop offset="0" stopColor="#7f8b98" />
          <stop offset="0.18" stopColor="#f6f9fc" />
          <stop offset="0.4" stopColor="#a9b4c0" />
          <stop offset="0.72" stopColor="#e3e9f0" />
          <stop offset="1" stopColor="#6f7b88" />
        </linearGradient>
        <linearGradient id="fcSteelDark" x1="0" x2="1">
          <stop offset="0" stopColor="#5f6b78" />
          <stop offset="0.28" stopColor="#dbe2ea" />
          <stop offset="0.68" stopColor="#98a4b1" />
          <stop offset="1" stopColor="#525e6b" />
        </linearGradient>
        <radialGradient id="fcFroth" cx="0.45" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff3df" />
          <stop offset="0.55" stopColor="#e9c99d" />
          <stop offset="1" stopColor="#b98a5a" />
        </radialGradient>
      </defs>
      {/* steam */}
      <g
        fill="none"
        stroke="rgba(236,243,250,0.6)"
        strokeWidth="4.5"
        strokeLinecap="round"
      >
        <path d="M66 40 C56 30, 76 22, 67 10" />
        <path d="M88 36 C78 26, 100 18, 90 6" />
        <path d="M110 42 C101 32, 119 26, 111 14" />
      </g>
      {/* davara */}
      <ellipse cx="88" cy="176" rx="80" ry="14" fill="url(#fcSteelDark)" />
      <path d="M10 150 L166 150 L154 176 Q88 190 22 176 Z" fill="url(#fcSteelDark)" />
      <ellipse cx="88" cy="150" rx="78" ry="13" fill="url(#fcSteel)" />
      <ellipse cx="88" cy="150" rx="66" ry="8.5" fill="#56616d" />
      {/* tumbler, with a raised band */}
      <path d="M50 62 L126 62 L116 158 Q88 166 60 158 Z" fill="url(#fcSteel)" />
      <path d="M56 104 L120 104 L119 112 L57 112 Z" fill="url(#fcSteelDark)" opacity="0.85" />
      <path d="M58 122 L118 122" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
      {/* rim */}
      <ellipse cx="88" cy="62" rx="39" ry="9" fill="#eef3f8" />
      {/* froth dome and drips over the rim */}
      <path
        d="M50 62 Q50 40 88 38 Q126 40 126 62 Q118 68 108 64 Q100 72 92 65 Q82 73 74 65 Q64 71 58 64 Q52 66 50 62 Z"
        fill="url(#fcFroth)"
      />
      <path d="M57 64 Q55 76 60 80 Q65 76 63 66 Z" fill="#e7c597" />
      <path d="M104 65 Q103 80 108 84 Q113 79 110 66 Z" fill="#e7c597" />
      <path d="M80 67 Q79 74 83 77 Q87 73 85 67 Z" fill="#ead0a8" />
      {/* bubbles */}
      <g fill="rgba(255,250,240,0.85)">
        <circle cx="72" cy="50" r="3.2" />
        <circle cx="82" cy="45" r="2.4" />
        <circle cx="97" cy="47" r="3" />
        <circle cx="108" cy="54" r="2.2" />
        <circle cx="64" cy="57" r="2" />
        <circle cx="90" cy="54" r="1.8" />
      </g>
    </svg>
  );
}

/**
 * Flower vine either side of a section title on the Winter card — the
 * corner vines from the Winter nameplate (public/nameplate.png). Placed
 * here rather than in the card's corners because the panels cover those.
 */
function HVine({ side }: { side: "left" | "right" }) {
  const flower = (x: number, y: number, colour: string, r: number) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx="0"
          cy={-r * 0.9}
          rx={r * 0.55}
          ry={r * 0.85}
          fill={colour}
          transform={`rotate(${a})`}
        />
      ))}
      <circle r={r * 0.42} fill="#ffd95a" />
    </g>
  );
  const leaf = (x: number, y: number, a: number) => (
    <ellipse
      key={`l${x}`}
      cx={x}
      cy={y}
      rx="8"
      ry="3.6"
      fill="#6ea546"
      transform={`rotate(${a} ${x} ${y})`}
    />
  );
  // The left vine is the right one mirrored, pinned to the title's left.
  const place: CSSProperties =
    side === "left"
      ? { right: "100%", marginRight: 10, transform: "translateY(-50%) scaleX(-1)" }
      : { left: "100%", marginLeft: 10, transform: "translateY(-50%)" };
  return (
    <svg
      width="230"
      height="48"
      viewBox="0 0 230 48"
      style={{ position: "absolute", top: "50%", pointerEvents: "none", ...place }}
    >
      <path
        d="M2 24 C 40 6, 70 42, 110 24 S 180 8, 226 22"
        fill="none"
        stroke="#7aa04a"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {leaf(26, 15, -25)}
      {leaf(62, 33, 25)}
      {leaf(98, 27, -20)}
      {leaf(140, 14, -15)}
      {leaf(176, 15, 15)}
      {leaf(212, 19, 5)}
      {flower(12, 20, "#a374e0", 7.5)}
      {flower(46, 22, "#f4ead2", 5.5)}
      {flower(80, 34, "#e2463c", 7)}
      {flower(122, 20, "#a374e0", 6.5)}
      {flower(160, 11, "#f2a33a", 6)}
      {flower(196, 21, "#f4ead2", 5)}
    </svg>
  );
}

function CornerCards() {
  const card = (
    label: string,
    suit: string,
    color: string,
    rotate: number,
    x: number,
    y: number,
  ) => (
    <div
      style={{
        position: "absolute",
        right: x,
        top: y,
        width: 70,
        height: 100,
        borderRadius: 9,
        background: "#f8f8f4",
        color,
        transform: `rotate(${rotate}deg)`,
        boxShadow: "0 8px 16px rgba(0, 0, 0, 0.42)",
        border: "1px solid rgba(0, 0, 0, 0.12)",
        fontWeight: 900,
        fontSize: 25,
        lineHeight: 1,
        padding: "10px 9px",
        boxSizing: "border-box",
      }}
    >
      <div>{label}</div>
      <div style={{ marginTop: 4 }}>{suit}</div>
    </div>
  );

  return (
    <div style={{ position: "absolute", right: 26, top: 24, zIndex: 1 }}>
      {card("A", "♥", "#c5162f", 8, 48, 0)}
      {card("A", "♠", "#111827", 15, 0, 6)}
    </div>
  );
}

function MiniAvatar({
  name,
  size,
  crowned = false,
}: {
  name: string;
  size: number;
  /** The night's biggest winner. Adds a tilted crown over the circle. */
  crowned?: boolean;
}) {
  const avatar = (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: avatarColor(name),
        border: "2px solid rgba(255, 255, 255, 0.38)",
        boxShadow: "0 3px 8px rgba(0, 0, 0, 0.42)",
        color: WHITE,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontSize: Math.round(size * 0.34),
        fontWeight: 900,
        textShadow: "0 1px 2px rgba(0, 0, 0, 0.6)",
      }}
    >
      {initials(name)}
    </span>
  );

  if (!crowned) return avatar;

  return (
    <span
      style={{
        position: "relative",
        width: size,
        height: size,
        flexShrink: 0,
        display: "inline-flex",
      }}
    >
      {avatar}
      {/* Drawn rather than an emoji: html-to-image rasterises this card, and
          emoji come out inconsistently through that path. Overhangs mostly
          to the left — the row has limited headroom above the avatar. */}
      <svg
        viewBox="0 0 24 18"
        aria-hidden="true"
        style={{
          position: "absolute",
          left: -size * 0.16,
          top: -size * 0.2,
          width: size * 0.78,
          height: size * 0.58,
          transform: "rotate(-22deg)",
        }}
      >
        <path
          d="M2 16 L2 5 L7 9 L12 2 L17 9 L22 5 L22 16 Z"
          fill={GOLD}
          stroke="#b8891f"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

const SummaryCard = forwardRef<HTMLDivElement, SummaryCardProps>(
  function SummaryCard(
    {
      startedAt,
      results,
      settlements,
      totalPot,
      inclusionNote,
      buyInsByPlayer,
      championPlayerId,
      championLabel,
      seasonal = false,
    },
    ref,
  ) {
    const playerCount = Math.max(results.length, 1);
    const settlementCount = Math.max(settlements.length, 1);
    const topWinner =
      [...results]
        .filter((r) => r.profitLoss > 0)
        .sort((a, b) => b.profitLoss - a.profitLoss)[0] ?? null;
    const theme = seasonal ? themeFor(startedAt) : FELT;
    const pressure = Math.max(playerCount - 8, settlementCount - 8, 0);
    const outerPadding = clamp(42 - pressure * 4, 32, 42);
    const gap = clamp(18 - pressure * 2, 14, 18);
    const headerHeight = clamp(170 - pressure * 10, 136, 170);
    const topWinnerBannerHeight = topWinner
      ? clamp(150 - pressure * 8, 128, 150)
      : 0;
    const totalPotPanelHeight = clamp(158 - pressure * 8, 128, 158);
    const sectionTitleHeight = 62;
    // The settlements heading grows a second line when there's an inclusion
    // note. Everything below is laid out off this, so it can't stay fixed.
    const settlementsTitleHeight = inclusionNote
      ? sectionTitleHeight + 30
      : sectionTitleHeight;
    const tableHeaderHeight = clamp(64 - pressure * 2, 58, 64);
    const tableTopOffset = 22;
    const tableRowHeight = clamp(
      68 - Math.max(0, playerCount - 8) * 5 - pressure * 2,
      52,
      68,
    );
    const tableHeight =
      sectionTitleHeight + tableHeaderHeight + tableRowHeight * playerCount;
    const visiblePanels = topWinner ? 5 : 4;
    const remainingHeight =
      CARD_HEIGHT -
      outerPadding * 2 -
      headerHeight -
      topWinnerBannerHeight -
      tableTopOffset -
      tableHeight -
      totalPotPanelHeight -
      gap * (visiblePanels - 1);
    const settlementsHeight = Math.max(360, remainingHeight);
    const rowFont = clamp(tableRowHeight * 0.48, 26, 34);
    const headerFont = clamp(rowFont - 7, 19, 25);
    const settlementRowHeight = Math.max(
      44,
      (settlementsHeight - settlementsTitleHeight - 14) / settlementCount,
    );
    const settlementFont = clamp(settlementRowHeight * 0.46, 23, 34);
    const titleFont = clamp(headerHeight * 0.42, 56, 70);
    const subtitleFont = clamp(headerHeight * 0.2, 27, 34);
    const winnerAmountFont = clamp(topWinnerBannerHeight * 0.5, 58, 78);

    return (
      <div
        ref={ref}
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          padding: outerPadding,
          boxSizing: "border-box",
          color: WHITE,
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
          background:
            theme.background,
          position: "relative",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          gap,
          textShadow: "0 3px 0 rgba(0, 0, 0, 0.5)",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(45deg, rgba(255,255,255,0.025) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.025) 50%, rgba(255,255,255,0.025) 75%, transparent 75%, transparent), radial-gradient(circle at 20% 20%, rgba(255,255,255,0.035), transparent 18%)",
            backgroundSize: "18px 18px, 360px 360px",
            opacity: 0.65,
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 16,
            border: `2px solid ${theme.innerBorder}`,
            borderRadius: 26,
            pointerEvents: "none",
          }}
        />
        {theme.mist && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: theme.mist,
            }}
          />
        )}
        {theme.corner === "coffee" ? (
          <FilterCoffee left={18} top={24} scale={pressure > 0 ? 0.82 : 0.95} />
        ) : (
          <ChipStack left={24} top={26} scale={pressure > 0 ? 0.75 : 0.9} />
        )}
        <CornerCards />

        <div
          style={{
            height: headerHeight,
            border: `2px solid ${theme.line}`,
            borderRadius: 22,
            background:
              theme.header,
            boxShadow:
              "inset 0 1px 0 rgba(255, 255, 255, 0.11), 0 8px 18px rgba(0, 0, 0, 0.3)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            zIndex: 2,
            marginLeft: pressure > 0 ? 132 : 170,
            marginRight: pressure > 0 ? 126 : 150,
          }}
        >
          {/* Season tab, straddling the box's top edge so it takes no
              height — every row below is laid out against fixed sizes. */}
          {theme.tab && (
            <div
              style={{
                position: "absolute",
                top: -19,
                left: "50%",
                transform: "translateX(-50%)",
                height: 36,
                padding: "0 22px",
                borderRadius: 18,
                background: "linear-gradient(180deg, #fff3cf, #e2b85a)",
                border: "2px solid rgba(255, 236, 180, 0.85)",
                boxShadow: "0 4px 10px rgba(0, 0, 0, 0.4)",
                color: "#0b3b30",
                fontSize: 20,
                fontWeight: 900,
                letterSpacing: "0.22em",
                lineHeight: "32px",
                whiteSpace: "nowrap",
                textShadow: "none",
              }}
            >
              {theme.tab}
            </div>
          )}
          <div
            style={{
              fontSize: titleFont,
              lineHeight: 0.95,
              fontWeight: 1000,
              letterSpacing: "0",
              color: WHITE,
              textShadow:
                "0 4px 0 rgba(0, 0, 0, 0.55), 0 0 18px rgba(255, 255, 255, 0.12)",
              whiteSpace: "nowrap",
            }}
          >
            GAME SUMMARY
          </div>
          <div
            style={{
              marginTop: pressure > 0 ? 4 : 8,
              color: theme.dateColor,
              fontSize: subtitleFont,
              fontWeight: 900,
              letterSpacing: "0",
              whiteSpace: "nowrap",
            }}
          >
            — {sessionDate(startedAt)} —
          </div>
        </div>

        {topWinner && (
          <div
            style={{
              height: topWinnerBannerHeight,
              border: `2px solid ${theme.line}`,
              borderRadius: 20,
              background:
                theme.winnerBanner,
              boxShadow:
                "0 8px 18px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: pressure > 0 ? 24 : 34,
              position: "relative",
              zIndex: 2,
            }}
          >
            <div
              style={{
                width: clamp(topWinnerBannerHeight * 0.64, 72, 88),
                height: clamp(topWinnerBannerHeight * 0.64, 72, 88),
                borderRadius: "50%",
                border: `4px solid ${GOLD}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                  "radial-gradient(circle at 35% 25%, #fff5a8, #d39a2c 58%, #7a4d10)",
                color: "#3b2706",
                fontSize: clamp(topWinnerBannerHeight * 0.34, 42, 52),
                fontWeight: 1000,
                boxShadow:
                  "0 0 18px rgba(255, 217, 90, 0.4), inset 0 4px 8px rgba(255, 255, 255, 0.36)",
                textShadow: "0 1px 0 rgba(255, 255, 255, 0.5)",
              }}
            >
              🏆
            </div>
            <div
              style={{
                minWidth: 0,
                maxWidth: 360,
              }}
            >
              <div
                style={{
                  color: WHITE,
                  fontSize: clamp(topWinnerBannerHeight * 0.23, 30, 38),
                  fontWeight: 1000,
                  letterSpacing: "0",
                  whiteSpace: "nowrap",
                }}
              >
                TOP WINNER
              </div>
              <div
                style={{
                  color: WHITE,
                  fontSize: clamp(topWinnerBannerHeight * 0.27, 34, 44),
                  fontWeight: 1000,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {topWinner.name}
              </div>
            </div>
            <div
              style={{
                color: GREEN,
                fontSize: winnerAmountFont,
                lineHeight: 1,
                fontWeight: 1000,
                fontVariantNumeric: "tabular-nums",
                textShadow:
                  "0 4px 0 rgba(0, 0, 0, 0.48), 0 0 18px rgba(92, 241, 111, 0.22)",
                whiteSpace: "nowrap",
              }}
            >
              +{formatINR(topWinner.profitLoss)}
            </div>
          </div>
        )}

        <div
          style={{
            height: tableHeight,
            border: `2px solid ${theme.line}`,
            borderRadius: 16,
            background: theme.panel,
            boxShadow:
              "0 8px 18px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
            display: "grid",
            gridTemplateRows: `${sectionTitleHeight}px ${tableHeaderHeight}px 1fr`,
            overflow: "hidden",
            position: "relative",
            zIndex: 2,
            marginTop: tableTopOffset,
          }}
        >
          <SectionTitle theme={theme}>PROFIT / LOSS</SectionTitle>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.25fr 1fr 1.12fr 1.2fr",
              alignItems: "center",
              padding: "0 26px",
              background: theme.panelDark,
              borderBottom: "1px solid rgba(255, 255, 255, 0.2)",
              color: WHITE,
              fontSize: headerFont,
              fontWeight: 1000,
              textTransform: "uppercase",
            }}
          >
            <div style={{ textAlign: "center" }}>Player</div>
            <div style={{ textAlign: "center" }}>Buy-In</div>
            <div style={{ textAlign: "center" }}>Chips Left</div>
            <div style={{ textAlign: "center" }}>Profit / Loss</div>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateRows: `repeat(${playerCount}, 1fr)`,
              minHeight: 0,
            }}
          >
            {results.length === 0 ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: MUTED,
                  fontSize: 30,
                  fontWeight: 800,
                }}
              >
                No player results yet.
              </div>
            ) : (
              results.map((r, idx) => (
                <div
                  key={r.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1.25fr 1fr 1.12fr 1.2fr",
                    alignItems: "center",
                    minWidth: 0,
                    padding: "0 26px",
                    borderTop:
                      idx === 0 ? "none" : "1px solid rgba(255, 255, 255, 0.14)",
                    background:
                      idx % 2 === 1
                        ? "rgba(255, 255, 255, 0.035)"
                        : "rgba(0, 0, 0, 0.05)",
                    fontSize: rowFont,
                    fontWeight: 900,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      minWidth: 0,
                    }}
                  >
                    <MiniAvatar
                      name={r.name}
                      size={clamp(rowFont + 14, 38, 50)}
                      crowned={topWinner?.id === r.id}
                    />
                    {/* The badge stacks under the name rather than sitting
                        beside it. The player column is the narrowest thing
                        on the card and a long name would start truncating to
                        make room; vertical slack inside the row is free. */}
                    <span style={{ minWidth: 0, lineHeight: 1.15 }}>
                      <span
                        style={{
                          display: "block",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          // The night's winner, in the same gold as the
                          // crown. Nothing else in this column uses gold, so
                          // it reads as "this one" without competing with
                          // the P/L colours.
                          color: topWinner?.id === r.id ? GOLD : undefined,
                        }}
                      >
                        {r.name}
                      </span>
                      {championPlayerId === r.id && championLabel && (
                        <span
                          style={{
                            display: "block",
                            fontSize: Math.round(rowFont * 0.36),
                            letterSpacing: "0.12em",
                            fontWeight: 900,
                            color: "rgba(255, 217, 90, 0.75)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {championLabel} CHAMP
                        </span>
                      )}
                    </span>
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                      color: WHITE,
                      minWidth: 0,
                    }}
                  >
                    {formatINR(r.totalBuyIn)}
                    {(() => {
                      const chain = buyInsByPlayer?.[r.id];
                      if (!chain || chain.length < 2) return null;
                      return (
                        <div
                          style={{
                            fontSize: Math.round(rowFont * 0.46),
                            fontWeight: 800,
                            color: MUTED,
                            letterSpacing: "-0.01em",
                            marginTop: 2,
                            lineHeight: 1,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {buyInChain(chain)}
                        </div>
                      );
                    })()}
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                      color: WHITE,
                    }}
                  >
                    {formatINR(r.chipsLeft)}
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      fontVariantNumeric: "tabular-nums",
                      color:
                        r.profitLoss > 0
                          ? GREEN
                          : r.profitLoss < 0
                            ? RED
                            : MUTED,
                    }}
                  >
                    {signedINR(r.profitLoss)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div
          style={{
            height: settlementsHeight,
            border: `2px solid ${theme.line}`,
            borderRadius: 16,
            background: theme.panel,
            boxShadow:
              "0 8px 18px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
            display: "grid",
            gridTemplateRows: `${settlementsTitleHeight}px 1fr`,
            overflow: "hidden",
            position: "relative",
            zIndex: 2,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <SectionTitle theme={theme}>SETTLEMENTS</SectionTitle>
            {inclusionNote && (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 21,
                  fontWeight: 700,
                  color: MUTED,
                  textAlign: "center",
                  padding: "0 24px",
                  lineHeight: "24px",
                }}
              >
                {inclusionNote}
              </div>
            )}
          </div>
          {settlements.length === 0 ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: MUTED,
                fontSize: 30,
                fontWeight: 900,
              }}
            >
              Everyone broke even. No payments needed.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateRows: `repeat(${settlements.length}, 1fr)`,
                minHeight: 0,
                padding: "0 34px 14px",
              }}
            >
              {settlements.map((s, idx) => (
                <div
                  key={`${s.from}-${s.to}-${s.amount}-${idx}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "36px minmax(0, 1fr) 66px minmax(0, 1fr) auto",
                    alignItems: "center",
                    columnGap: 16,
                    borderTop:
                      idx === 0 ? "none" : "1px solid rgba(255, 255, 255, 0.13)",
                    color: WHITE,
                    fontSize: settlementFont,
                    fontWeight: 900,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      color: GOLD,
                      textAlign: "center",
                      fontSize: settlementFont + 2,
                    }}
                  >
                    •
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      minWidth: 0,
                    }}
                  >
                    <MiniAvatar name={s.from} size={clamp(settlementFont + 8, 30, 42)} />
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.from}
                    </span>
                  </div>
                  <div
                    style={{
                      color: "#8ef49b",
                      fontSize: settlementFont + 12,
                      fontWeight: 1000,
                      textAlign: "center",
                      lineHeight: 1,
                    }}
                  >
                    →
                  </div>
                  <div
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.to}
                  </div>
                  <div
                    style={{
                      marginLeft: 12,
                      color: GOLD,
                      fontVariantNumeric: "tabular-nums",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formatINR(s.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            height: totalPotPanelHeight,
            border: `2px solid ${theme.line}`,
            borderRadius: 18,
            background:
              theme.potPanel,
            boxShadow:
              "0 8px 20px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
            display: "grid",
            gridTemplateColumns: "120px minmax(0, 1fr) auto",
            alignItems: "center",
            gap: 20,
            padding: "14px 32px",
            boxSizing: "border-box",
            position: "relative",
            zIndex: 2,
          }}
        >
          <ChipStack right={-8} bottom={-38} scale={0.55} />
          <div
            style={{
              width: clamp(totalPotPanelHeight * 0.56, 74, 90),
              height: clamp(totalPotPanelHeight * 0.56, 74, 90),
              borderRadius: "50%",
              border: `3px solid ${GOLD}`,
              background:
                "radial-gradient(circle at 35% 25%, #fff2a2, #c78d28 60%, #4b2f08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#372405",
              fontSize: clamp(totalPotPanelHeight * 0.28, 38, 48),
              fontWeight: 1000,
              textShadow: "0 1px 0 rgba(255, 255, 255, 0.55)",
              boxShadow: "0 0 18px rgba(255, 217, 90, 0.34)",
            }}
          >
            ₹
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                color: GOLD,
                fontSize: clamp(totalPotPanelHeight * 0.2, 26, 32),
                fontWeight: 1000,
                letterSpacing: "0",
              }}
            >
              TOTAL POT
            </div>
            <div
              style={{
                marginTop: 2,
                color: WHITE,
                fontSize: clamp(totalPotPanelHeight * 0.2, 26, 32),
                fontWeight: 1000,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              SESSION TOTAL
            </div>
          </div>
          <div
            style={{
              color: GOLD,
              fontSize: clamp(totalPotPanelHeight * 0.34, 44, 56),
              fontWeight: 1000,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
              paddingRight: 178,
            }}
          >
            {formatINR(totalPot)}
          </div>
        </div>

        {/* Watermark — absolutely positioned so it never disturbs the layout math */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 14,
            textAlign: "center",
            fontSize: 18,
            letterSpacing: "0.32em",
            color: theme.watermark,
            fontWeight: 700,
            zIndex: 3,
            pointerEvents: "none",
            textShadow: "0 1px 2px rgba(0, 0, 0, 0.5)",
          }}
        >
          pokeresh.com
        </div>
      </div>
    );
  },
);

export default SummaryCard;
