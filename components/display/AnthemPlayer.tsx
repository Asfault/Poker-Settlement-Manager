"use client";

import { useEffect, useRef, useState } from "react";
import type { DisplayAnthem } from "@/lib/db/display";

/**
 * The champion's anthem, full screen with sound (migration 017).
 *
 * The video is mounted and preloaded whenever one is uploaded, so it starts
 * the instant the host taps Play. A play is the `started_at` the host's
 * phone writes; the TV plays each one it hasn't seen, provided it sees it
 * within START_GRACE_MS — so a TV that loads mid-anthem, or after one, stays
 * quiet rather than replaying it.
 *
 * Sound: the Fire TV's browser won't play audio until someone has pressed
 * something on the page since it loaded. When play() is refused for that
 * reason, the TV asks for one press of OK and starts from inside that key
 * press, which is allowed. It never plays the anthem silently.
 *
 * Sits above everything, the shot clock included (z-70).
 */

const START_GRACE_MS = 10_000;
/** Nobody pressed OK: give up on the prompt after this long. */
const PROMPT_GIVE_UP_MS = 3 * 60 * 1000;

type Mode = "idle" | "playing" | "prompt";

export default function AnthemPlayer({
  anthem,
  serverOffsetMs,
  onActiveChange,
}: {
  anthem: DisplayAnthem | null;
  serverOffsetMs: number;
  onActiveChange: (active: boolean) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const seen = useRef<string | null>(null);
  const [mode, setMode] = useState<Mode>("idle");

  const url = anthem?.url ?? null;
  const startedAt = anthem?.started_at ?? null;

  useEffect(() => {
    onActiveChange(mode !== "idle");
  }, [mode, onActiveChange]);

  // A new start from the host, or a stop.
  useEffect(() => {
    const v = video.current;
    if (!url || !v) return;

    if (startedAt === null) {
      seen.current = null;
      v.pause();
      setMode("idle");
      return;
    }
    if (startedAt === seen.current) return;
    seen.current = startedAt;

    const elapsed = Date.now() + serverOffsetMs - new Date(startedAt).getTime();
    if (elapsed > START_GRACE_MS) return;

    v.currentTime = 0;
    v.muted = false;
    setMode("playing");
    // Older WebViews return undefined rather than a promise.
    const p = v.play() as Promise<void> | undefined;
    p?.catch((e: unknown) => {
      const blocked =
        e instanceof DOMException && e.name === "NotAllowedError";
      setMode(blocked ? "prompt" : "idle");
    });
    // serverOffsetMs is read, not reacted to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, startedAt]);

  // The prompt: any key (OK on the remote) or a click starts it with sound.
  useEffect(() => {
    if (mode !== "prompt") return;
    function go(e: Event) {
      e.preventDefault();
      const v = video.current;
      if (!v) return;
      v.currentTime = 0;
      v.muted = false;
      setMode("playing");
      const p = v.play() as Promise<void> | undefined;
      p?.catch(() => setMode("prompt"));
    }
    const giveUp = setTimeout(() => setMode("idle"), PROMPT_GIVE_UP_MS);
    window.addEventListener("keydown", go);
    window.addEventListener("click", go);
    return () => {
      clearTimeout(giveUp);
      window.removeEventListener("keydown", go);
      window.removeEventListener("click", go);
    };
  }, [mode]);

  if (!url) return null;

  return (
    <div
      className={`absolute inset-0 z-[70] ${
        mode === "idle" ? "invisible pointer-events-none" : "bg-black"
      }`}
    >
      <video
        ref={video}
        src={url}
        preload="auto"
        playsInline
        onEnded={() => setMode("idle")}
        className={`absolute inset-0 w-full h-full object-contain ${
          mode === "playing" ? "" : "opacity-0"
        }`}
      />

      {mode === "prompt" && (
        <div className="absolute inset-0 bg-[#0e0d0b] flex flex-col items-center justify-center text-center animate-[fadeIn_300ms_ease-out]">
          <svg
            viewBox="0 0 24 24"
            fill="#e9c46a"
            aria-hidden="true"
            style={{ width: "9vh", height: "9vh", marginBottom: "3vh" }}
          >
            <path d="M3.5 17.5 2.6 7.8l5.1 3.9L12 4.6l4.3 7.1 5.1-3.9-.9 9.7z" />
            <rect x="3.5" y="18.8" width="17" height="1.8" rx=".6" />
          </svg>
          <div
            className="uppercase font-semibold text-[#e9c46a]"
            style={{ fontSize: "3.2vh", letterSpacing: "0.28em", marginBottom: "2.4vh" }}
          >
            The anthem is ready
          </div>
          <div
            className="font-extrabold text-white leading-none flex items-center"
            style={{ fontSize: "11vh" }}
          >
            Press
            <span
              className="inline-grid place-items-center rounded-full font-extrabold text-[#e9c46a]"
              style={{
                width: "11vh",
                height: "11vh",
                border: "0.6vh solid #e9c46a",
                fontSize: "4vh",
                margin: "0 1.4vh",
              }}
            >
              OK
            </span>
            to play
          </div>
          <div className="text-white/45" style={{ fontSize: "3.4vh", marginTop: "3.4vh" }}>
            The TV needs one button press before it can play sound
          </div>
        </div>
      )}
    </div>
  );
}
