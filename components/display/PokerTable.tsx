"use client";

import type { LiveRow } from "@/lib/display/derive";
import { useCountUp } from "@/lib/display/useCountUp";
import { buyInChain, formatINR } from "@/lib/format";
import DisplayAvatar from "./DisplayAvatar";
import TiltAura from "./TiltAura";
import TiltStamp from "./TiltStamp";
import NamePlate from "./NamePlate";

/**
 * The live board.
 *
 * The room and the table are a single background image, so nothing here
 * draws furniture — players are positioned around the oval that's already
 * in the picture, and the pot sits on its felt.
 *
 * Seats come from an ellipse tuned to match that table, so the layout
 * adapts from 3 players to 10 without hand-placing anything. The host is
 * pinned to top-centre; everyone else fills clockwise in session order.
 */

interface Seat {
  row: LiveRow;
  x: number;
  y: number;
  /** 0 at the back of the table, 1 at the front — drives depth. */
  depth: number;
  /**
   * Where this seat's nameplate goes. "under" is the normal stacked layout;
   * "left"/"right" push it out to the side of the artwork instead.
   *
   * Only the upper-side seats of a six-player table use this. At six, the
   * layout puts seats at top-centre, upper-right, lower-right, bottom-centre,
   * lower-left and upper-left — so the two upper-side seats are the only
   * ones with another player directly beneath them on the same side, whose
   * artwork lands squarely on their plate. Seven players spread the seats
   * differently and don't have the problem, so this deliberately does not
   * apply there.
   */
  plate: "under" | "left" | "right";
}

// Tuned against the backdrop art: centre and radii of its table oval.
const CX = 50;
const CY = 52;
const RX = 40;
const RY = 29;

// Where the pot sits on the felt.
const POT_X = 50;
const POT_Y = 50;

/**
 * Side-plate placement, as percentages of the seat's own box.
 *
 * Y is low on the artwork so the plate reads as belonging to that player
 * rather than floating beside their head. The inset overlaps the artwork
 * deliberately — stepping a full width clear would push the plate off the
 * edge of the screen on the outermost seats.
 */
const SIDE_PLATE_Y = 72;
const SIDE_PLATE_INSET = 50;

function layout(rows: LiveRow[]): Seat[] {
  const n = rows.length;
  if (n === 0) return [];

  const hostIndex = rows.findIndex((r) => r.isHost);
  const ordered =
    hostIndex > 0
      ? [...rows.slice(hostIndex), ...rows.slice(0, hostIndex)]
      : rows;

  return ordered.map((row, i) => {
    const angle = (-90 + (360 / n) * i) * (Math.PI / 180);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    return {
      row,
      x: CX + RX * cos,
      y: CY + RY * sin,
      // -1 at the back, +1 at the front.
      depth: (sin + 1) / 2,
      // At six, indices 1 and 5 are the upper-right and upper-left seats.
      plate:
        n === 6 && (i === 1 || i === 5)
          ? cos > 0
            ? "right"
            : "left"
          : "under",
    } satisfies Seat;
  });
}

/**
 * How large each seat block draws, by table size.
 *
 * Seven and eight players at 1.0 is the reference — that's the case tuned
 * against the backdrop, and it sits correctly. Five and six were at 1.15,
 * which made every block 15% taller without moving the seats any further
 * apart: the front row's plates ran off the bottom of the screen and their
 * artwork reached up over the plates behind. They now use the same 1.0.
 *
 * Four and under keeps 1.35 — with that few seats there's genuinely more
 * room, and the table looks empty otherwise.
 *
 * Anything changed here must leave 7-player tables untouched.
 */
function seatScale(n: number): number {
  if (n <= 4) return 1.35;
  return n <= 8 ? 1 : 0.82;
}

export default function PokerTable({
  rows,
  pot,
  startedAt,
  now,
  championId = null,
  championLabel = null,
}: {
  rows: LiveRow[];
  pot: number;
  startedAt: number;
  now: number;
  /**
   * Last season's champion (`derived.lastSeason.championId`). Their seat
   * gets a slow gold halo for the whole night — subtle, but you can find
   * the champ from across the room. Null when there isn't a single one.
   */
  championId?: string | null;
  /** The season word, "AUTUMN". Shown as "AUTUMN CHAMPION" — no year, by
   *  the host's choice (the summary image keeps "AUTUMN 26 CHAMP"). */
  championLabel?: string | null;
}) {
  const seats = layout(rows);
  const scale = seatScale(rows.length);

  // The pot ticks up rather than jumping by thousands between polls.
  const shownPot = useCountUp(pot);

  /**
   * Whoever bought in within the last few seconds gets a flare on their seat.
   * `now` ticks every 10s in DisplayShell, so this resolves itself without
   * any extra state.
   */
  const FLARE_MS = 6000;
  const justBoughtIn = new Set(
    rows
      .filter((r) => r.lastBuyInAt !== null && now - r.lastBuyInAt < FLARE_MS)
      .map((r) => r.playerId),
  );

  /** Deepest pockets tonight, once it's meaningful. Gets a gold aura. */
  const atm = [...rows]
    .filter((r) => r.buyInCount >= 3)
    .sort((a, b) => b.totalBuyIn - a.totalBuyIn)[0];

  /**
   * The clock runs from the FIRST BUY-IN, not from when the session row was
   * created. There's usually a stretch of arriving, sitting down and arguing
   * about stakes before anyone plays, and counting that made every night look
   * longer than it was.
   */
  const firstBuyInAt = rows.reduce<number | null>((earliest, r) => {
    const first = r.buyIns[0]?.at;
    if (first === undefined) return earliest;
    return earliest === null || first < earliest ? first : earliest;
  }, null);

  const from = firstBuyInAt ?? startedAt;
  const mins =
    firstBuyInAt === null ? 0 : Math.max(0, Math.floor((now - from) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const elapsed = h > 0 ? `${h}h ${m}m` : `${m}m`;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* The room — table and all */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/table-room.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Elapsed */}
      <div className="absolute top-[3vh] right-[3vw] text-right z-30">
        <div className="uppercase tracking-[0.22em] text-white/40 font-semibold text-[clamp(11px,1.1vw,20px)]">
          Elapsed
        </div>
        <div className="text-[#e9c46a] font-black leading-none text-[clamp(26px,2.6vw,48px)]">
          {elapsed}
        </div>
      </div>

      {/* Pot, sitting on the felt */}
      <div
        className="absolute z-20 text-center"
        style={{
          left: `${POT_X}%`,
          top: `${POT_Y}%`,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div className="uppercase tracking-[0.34em] text-white/45 font-bold text-[clamp(10px,1.05vw,19px)]">
          Total pot
        </div>
        <div
          className="text-[#ffd95a] font-black leading-none text-[clamp(40px,5.4vw,115px)]"
          style={{
            textShadow:
              "0 0.4vh 2.5vh rgba(0,0,0,0.85), 0 0 4vh rgba(255,200,90,0.3)",
          }}
        >
          {formatINR(shownPot)}
        </div>
      </div>

      {/* Seats */}
      {seats.map(({ row, x, y, depth, plate }) => {
        // Players at the front of the table read slightly larger.
        const depthScale = scale * (0.9 + depth * 0.2);
        const champ = championId !== null && row.playerId === championId;
        return (
          <div
            key={row.playerId}
            className="absolute text-center"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
              width: `${17 * depthScale}%`,
              // Front players overlap those behind them.
              zIndex: 10 + Math.round(depth * 10),
            }}
          >
            {/* Spotlight pooling on this seat */}
            <div
              className="absolute pointer-events-none"
              style={{
                left: "50%",
                top: "42%",
                transform: "translate(-50%, -50%)",
                width: "165%",
                height: "150%",
                // Tilt wins over ATM — being on tilt is the more urgent fact.
                background: row.tilted
                  ? "radial-gradient(ellipse at 50% 38%, rgba(255,90,70,0.34) 0%, rgba(220,40,35,0.16) 40%, transparent 70%)"
                  : atm && atm.playerId === row.playerId
                    ? "radial-gradient(ellipse at 50% 38%, rgba(255,206,84,0.44) 0%, rgba(233,180,60,0.2) 40%, transparent 70%)"
                    : row.isHost
                      ? "radial-gradient(ellipse at 50% 38%, rgba(255,214,140,0.36) 0%, rgba(255,196,110,0.16) 38%, transparent 68%)"
                      : "radial-gradient(ellipse at 50% 38%, rgba(255,240,215,0.2) 0%, rgba(255,230,190,0.08) 40%, transparent 68%)",
              }}
            />

            {/* Champion's halo: a warm gold glow behind the artwork that
                slowly breathes. Sits under tilt and the ATM gold, which
                are about tonight; this is about last season. The outer
                div positions it, the inner one animates — the animation
                owns `transform`, so they can't share an element. */}
            {champ && (
              <div
                aria-hidden="true"
                className="absolute pointer-events-none"
                style={{
                  left: "50%",
                  top: "40%",
                  width: "125%",
                  height: "118%",
                  transform: "translate(-50%, -50%)",
                }}
              >
                <div
                  className="champion-halo w-full h-full"
                  style={{
                    background:
                      "radial-gradient(ellipse at 50% 48%, rgba(255,226,150,0.62) 0%, rgba(255,200,95,0.34) 34%, rgba(255,190,80,0.12) 52%, transparent 68%)",
                  }}
                />
              </div>
            )}

            <div className="flex items-end justify-center relative">
              {row.tilted && <TiltAura scale={depthScale} />}

              {row.characterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={row.characterUrl}
                  alt={row.displayName}
                  className={`relative object-contain ${
                    justBoughtIn.has(row.playerId) ? "seat-flare-art" : ""
                  }`}
                  style={{
                    height: `${16 * depthScale}vw`,
                    maxHeight: `${34 * depthScale}vh`,
                    filter: row.tilted
                      ? "drop-shadow(0 0 1vw rgba(255,70,60,0.8)) drop-shadow(0 0 2.2vw rgba(220,30,30,0.5))"
                      : atm && atm.playerId === row.playerId
                        ? "drop-shadow(0 0 1vw rgba(255,206,84,0.75)) drop-shadow(0 0 2.2vw rgba(233,180,60,0.45))"
                        : champ
                          ? "drop-shadow(0 0 0.6vw rgba(255,224,150,0.9)) drop-shadow(0 0 1.6vw rgba(255,200,95,0.45)) drop-shadow(0 1.2vh 2.2vh rgba(0,0,0,0.8))"
                          : "drop-shadow(0 1.2vh 2.2vh rgba(0,0,0,0.8))",
                  }}
                />
              ) : (
                <div
                  className={`relative ${
                    justBoughtIn.has(row.playerId) ? "seat-flare" : ""
                  }`}
                >
                  <DisplayAvatar
                    name={row.displayName}
                    photoUrl={row.photoUrl}
                    size={120 * depthScale}
                    ring={
                      row.tilted
                        ? "rgba(255,92,92,0.9)"
                        : atm && atm.playerId === row.playerId
                          ? "rgba(255,206,84,0.9)"
                          : champ
                            ? "rgba(255,226,150,0.95)"
                            : row.isHost
                            ? "rgba(255,214,140,0.85)"
                            : undefined
                    }
                  />
                </div>
              )}

              {row.tilted && <TiltStamp scale={depthScale} />}

              {/* "AUTUMN CHAMPION", pinned to the foot of the artwork just
                  above the nameplate. Above the plate in z-order, since the
                  plate rides up over the art's feet. */}
              {champ && championLabel && (
                <div
                  className="absolute left-1/2 whitespace-nowrap font-black"
                  style={{
                    bottom: `${0.2 * depthScale}vw`,
                    transform: "translateX(-50%)",
                    zIndex: 5,
                    padding: `${0.18 * depthScale}vw ${0.7 * depthScale}vw`,
                    borderRadius: "999px",
                    fontSize: `${0.78 * depthScale}vw`,
                    letterSpacing: "0.16em",
                    lineHeight: 1.2,
                    color: "#3a2606",
                    background: "linear-gradient(180deg, #fff1c2, #e3b04f)",
                    border: "1px solid rgba(255,245,210,0.9)",
                    boxShadow:
                      "0 0.3vh 0.9vh rgba(0,0,0,0.55), 0 0 1.2vw rgba(255,214,120,0.45)",
                  }}
                >
                  {championLabel} CHAMPION
                </div>
              )}
            </div>

            <div className="relative">
              {/* Buy-in history goes inside the plate, just above the
                  amount — hidden on a single buy-in, where it'd only
                  repeat the total.

                  Side plates are absolutely positioned so they sit beside
                  the artwork instead of under it, out of the path of the
                  player below. 35% of the seat's own width keeps them on
                  screen — a full step outside would run off the edge. */}
              {plate === "under" ? (
                <NamePlate
                  name={row.displayName}
                  amount={formatINR(row.totalBuyIn)}
                  history={
                    row.buyIns.length >= 2
                      ? buyInChain(row.buyIns.map((b) => b.amount))
                      : undefined
                  }
                  scale={depthScale}
                  highlight={row.isHost}
                />
              ) : (
                <div
                  className="absolute"
                  style={{
                    top: `${SIDE_PLATE_Y}%`,
                    [plate === "right" ? "left" : "right"]:
                      `${SIDE_PLATE_INSET}%`,
                    transform: "translateY(-50%)",
                    width: `${16.5 * depthScale}vw`,
                  }}
                >
                  <NamePlate
                    name={row.displayName}
                    amount={formatINR(row.totalBuyIn)}
                    history={
                      row.buyIns.length >= 2
                        ? buyInChain(row.buyIns.map((b) => b.amount))
                        : undefined
                    }
                    scale={depthScale}
                    highlight={row.isHost}
                    attached={false}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
