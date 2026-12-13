"use client";

import type { Card, ChampionIcon } from "@/lib/display/content";
import DisplayAvatar from "./DisplayAvatar";

const GOLD = "#e9c46a";
const RUN = "12s linear both"; // CHAMPION_MS in lib/display/champion.ts

/**
 * Full-screen champion card. Art on the left at full height, anchored to the
 * bottom, faint gold glow behind; text on the right. Owns its own background
 * (#0e0d0b) and fades it out with everything else, so the board comes back
 * smoothly rather than the overlay vanishing at once.
 *
 * Timeline in the `champ*` keyframes in globals.css. Sized in vh/vw only.
 */
export default function ChampionCard({ card }: { card: Card }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: "#0e0d0b", animation: `champBg ${RUN}` }}
    >
      <div
        className="absolute"
        style={{
          left: "-6vw",
          bottom: "-20vh",
          width: "72vw",
          height: "130vh",
          background:
            "radial-gradient(closest-side, rgba(233,196,106,0.20), rgba(233,196,106,0.07) 55%, transparent 80%)",
          animation: `champGlow ${RUN}`,
        }}
      />

      {card.artUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.artUrl}
          alt=""
          aria-hidden="true"
          className="absolute object-contain object-bottom"
          style={{
            left: "9vw",
            bottom: 0,
            height: "95vh",
            width: "auto",
            maxWidth: "36vw",
            transformOrigin: "50% 100%",
            filter: "drop-shadow(0 0 2.2vh rgba(233,196,106,0.35))",
            animation: `champAvatar ${RUN}`,
          }}
        />
      ) : (
        // No cut-out art: the photo in a big gold ring, centred on the left.
        <div className="absolute inset-y-0 left-0 w-[45vw] flex items-center justify-center">
          <div style={{ animation: `champAvatar ${RUN}` }}>
            <DisplayAvatar
              name={card.body ?? ""}
              photoUrl={card.photoUrl}
              size="62vh"
              ring={GOLD}
            />
          </div>
        </div>
      )}

      <div
        className="absolute inset-y-0 flex flex-col justify-center"
        style={{ left: "47vw", right: "6vw", animation: `champText ${RUN}` }}
      >
        {card.icon && (
          <div style={{ width: "7vh", height: "7vh", color: GOLD, marginBottom: "3.2vh" }}>
            <Icon name={card.icon} />
          </div>
        )}
        {card.eyebrow && (
          <div
            className="uppercase font-semibold"
            style={{ color: GOLD, fontSize: "2.6vh", letterSpacing: "0.28em", marginBottom: "2.6vh" }}
          >
            {card.eyebrow}
          </div>
        )}
        <div
          className="font-extrabold text-white"
          style={{ fontSize: "7.4vh", lineHeight: 1.08, letterSpacing: "-0.015em", textWrap: "balance" }}
        >
          {card.title}
        </div>
        {card.subtitle && (
          <div
            className={card.plainSubtitle ? "font-medium" : "uppercase font-semibold"}
            style={{
              color: GOLD,
              marginTop: "4vh",
              fontSize: card.plainSubtitle ? "3.4vh" : "2.6vh",
              letterSpacing: card.plainSubtitle ? "0.01em" : "0.22em",
            }}
          >
            {card.subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

function Icon({ name }: { name: ChampionIcon }) {
  const line = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const box = { viewBox: "0 0 24 24", width: "100%", height: "100%", "aria-hidden": true };
  switch (name) {
    case "crown":
      return (
        <svg {...box} fill="currentColor">
          <path d="M3.5 17.5 2.6 7.8l5.1 3.9L12 4.6l4.3 7.1 5.1-3.9-.9 9.7z" />
          <rect x="3.5" y="18.8" width="17" height="1.8" rx=".6" />
        </svg>
      );
    case "dinner":
      return (
        <svg {...box} {...line}>
          <path d="M2.5 18h19" />
          <path d="M4.5 18a7.5 7.5 0 0 1 15 0" />
          <path d="M12 10.5V8.5" />
          <path d="M10 8h4" />
        </svg>
      );
    case "trophy":
      return (
        <svg {...box} {...line}>
          <path d="M7.5 3.5h9v5.5a4.5 4.5 0 0 1-9 0z" />
          <path d="M7.5 5.5H4.5a3 3 0 0 0 3.3 4" />
          <path d="M16.5 5.5h3a3 3 0 0 1-3.3 4" />
          <path d="M12 13.5v3.5" />
          <path d="M8.5 20.5h7" />
          <path d="M9.5 17h5v3.5h-5z" />
        </svg>
      );
    case "chart":
      return (
        <svg {...box} {...line} strokeWidth={1.8}>
          <path d="M3 20.5h18" />
          <path d="M6 17V12" />
          <path d="M10.5 17V8" />
          <path d="M15 17v-3.5" />
          <path d="M19.5 17V4.5" />
        </svg>
      );
    case "star":
      return (
        <svg {...box} fill="currentColor">
          <path d="m12 2.8 2.7 6 6.5.6-4.9 4.3 1.5 6.4L12 16.8l-5.8 3.3 1.5-6.4-4.9-4.3 6.5-.6z" />
        </svg>
      );
  }
}
