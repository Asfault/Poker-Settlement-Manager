"use client";

import { useEffect, useRef, useState } from "react";
import {
  ANTHEM_MAX_BYTES,
  AnthemSettings,
  getAnthem,
  readVideoDuration,
  uploadAnthem,
} from "@/lib/db/anthem";
import Button from "@/components/Button";
import Card from "@/components/Card";
import { errorMessage } from "@/lib/errors";
import { formatSeconds, useAnthemPlayback } from "./useAnthemPlayback";
import { PlayIcon } from "./AnthemIcons";

/**
 * Host → Display: the champion's anthem. Upload or replace the video, and
 * play it on the TV any time — so the sound can be tested before anyone
 * arrives. The live session has its own Play button for the night itself.
 */
export default function AnthemCard() {
  // undefined = loading, null = migration 017 not run yet
  const [anthem, setAnthem] = useState<AnthemSettings | null | undefined>(
    undefined,
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const playback = useAnthemPlayback(anthem ?? null, setError);

  useEffect(() => {
    getAnthem()
      .then(setAnthem)
      .catch(() => setAnthem(null));
  }, []);

  async function onFile(file: File | undefined) {
    if (!file || !anthem) return;
    setError(null);
    if (file.type !== "video/mp4" && !file.name.toLowerCase().endsWith(".mp4")) {
      setError("It needs to be an MP4 video.");
      return;
    }
    if (file.size > ANTHEM_MAX_BYTES) {
      setError(
        `That's ${mb(file.size)}. The limit is 50 MB — export it smaller and try again.`,
      );
      return;
    }
    setUploading(true);
    try {
      const durationMs = await readVideoDuration(file);
      setAnthem(await uploadAnthem(file, durationMs, anthem.path));
    } catch (e) {
      setError(errorMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  if (anthem === undefined) return null;

  return (
    <Card className="p-5 mt-4">
      <h2 className="text-sm uppercase tracking-wide text-white/50 mb-3">
        Anthem
      </h2>

      {anthem === null ? (
        <p className="text-white/50 text-sm">
          Run migration 017 in Supabase to turn this on.
        </p>
      ) : (
        <>
          {anthem.url ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 px-3 py-2.5 mb-3">
              <div className="w-16 aspect-video rounded-md bg-gradient-to-br from-[#5a1420] via-[#1b2340] to-[#6b5520] grid place-items-center text-gold-400 shrink-0">
                <PlayIcon />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm truncate">
                  {anthem.name ?? "Anthem"}
                </div>
                <div className="text-white/50 text-xs">
                  {[
                    anthem.bytes ? mb(anthem.bytes) : null,
                    anthem.durationMs
                      ? formatSeconds(Math.round(anthem.durationMs / 1000))
                      : null,
                    anthem.uploadedAt
                      ? `uploaded ${new Date(anthem.uploadedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-white/50 text-sm mb-3">
              No anthem yet. Upload an MP4 of up to 50 MB.
            </p>
          )}

          {error && <p className="text-loss text-sm mb-3">{error}</p>}

          <input
            ref={input}
            type="file"
            accept="video/mp4,.mp4"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={uploading}
              onClick={() => input.current?.click()}
            >
              {uploading
                ? "Uploading…"
                : anthem.url
                  ? "Replace video"
                  : "Upload video"}
            </Button>
            {anthem.url && (
              <Button
                size="sm"
                variant="secondary"
                disabled={uploading}
                onClick={playback.toggle}
              >
                {playback.playing
                  ? `Stop · ${formatSeconds(playback.secondsLeft)}`
                  : "Play on TV"}
              </Button>
            )}
          </div>
          <p className="text-white/35 text-xs mt-3">
            {uploading
              ? "A 35 MB video can take a minute on mobile data. Keep this page open."
              : "Play on TV works any time, so you can test the sound before people arrive. Replace it each season with the new champion's anthem."}
          </p>
        </>
      )}
    </Card>
  );
}

function mb(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
