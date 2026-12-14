"use client";

import { useEffect, useState } from "react";
import {
  ANTHEM_FALLBACK_MS,
  AnthemSettings,
  setAnthemStartedAt,
} from "@/lib/db/anthem";

/**
 * Play / stop for the anthem, shared by the live session and Host → Display.
 * Optimistic like the shot clock: the label flips at once, and reverts if
 * the write fails. "Playing" ends on its own when the video's length is up.
 */
export function useAnthemPlayback(
  anthem: AnthemSettings | null,
  onError: (message: string) => void,
) {
  const durationMs = anthem?.durationMs ?? ANTHEM_FALLBACK_MS;
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setStartedAt(anthem?.startedAt ? new Date(anthem.startedAt).getTime() : null);
  }, [anthem?.startedAt]);

  const playing = startedAt !== null && now < startedAt + durationMs;

  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [startedAt]);

  async function toggle() {
    const prev = startedAt;
    const next = playing ? null : Date.now();
    setStartedAt(next);
    setNow(Date.now());
    try {
      await setAnthemStartedAt(next);
    } catch {
      setStartedAt(prev);
      onError("Could not reach the TV");
    }
  }

  const secondsLeft = playing
    ? Math.max(0, Math.ceil((startedAt + durationMs - now) / 1000))
    : 0;

  return { playing, secondsLeft, toggle };
}

export function formatSeconds(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
