"use client";

import { supabase } from "@/lib/supabase";

/**
 * The champion's anthem — one video, played on the TV on demand.
 * Settings live on app_settings (migration 017); the file in the public
 * `anthem` bucket. Replaced each season from Host → Display.
 */

export interface AnthemSettings {
  url: string | null;
  path: string | null;
  name: string | null;
  bytes: number | null;
  durationMs: number | null;
  uploadedAt: string | null;
  /** When the current play started, or null. Like the shot clock. */
  startedAt: string | null;
}

/** Supabase free plan's per-file ceiling, and the bucket's limit. */
export const ANTHEM_MAX_BYTES = 50 * 1024 * 1024;
/** Used for the countdown if the duration couldn't be read at upload. */
export const ANTHEM_FALLBACK_MS = 40_000;

const COLUMNS =
  "anthem_url, anthem_path, anthem_name, anthem_bytes, anthem_duration_ms, anthem_uploaded_at, anthem_started_at";

interface Row {
  anthem_url: string | null;
  anthem_path: string | null;
  anthem_name: string | null;
  anthem_bytes: number | null;
  anthem_duration_ms: number | null;
  anthem_uploaded_at: string | null;
  anthem_started_at: string | null;
}

function fromRow(r: Row): AnthemSettings {
  return {
    url: r.anthem_url,
    path: r.anthem_path,
    name: r.anthem_name,
    bytes: r.anthem_bytes,
    durationMs: r.anthem_duration_ms,
    uploadedAt: r.anthem_uploaded_at,
    startedAt: r.anthem_started_at,
  };
}

/** Null when migration 017 hasn't been run — callers just hide the feature. */
export async function getAnthem(): Promise<AnthemSettings | null> {
  const { data, error } = await supabase
    .from("app_settings")
    .select(COLUMNS)
    .eq("id", 1)
    .single();
  if (error || !data) return null;
  return fromRow(data as unknown as Row);
}

/**
 * Upload a new anthem and make it the one the TV plays. A fresh path each
 * time, so the TV never plays a cached copy of the old video; the old file
 * is deleted afterwards (best effort).
 */
export async function uploadAnthem(
  file: File,
  durationMs: number | null,
  previousPath: string | null,
): Promise<AnthemSettings> {
  const path = `anthem-${Date.now()}.mp4`;
  const { error: upErr } = await supabase.storage
    .from("anthem")
    .upload(path, file, { contentType: "video/mp4", upsert: false });
  if (upErr) throw upErr;

  const { data: pub } = supabase.storage.from("anthem").getPublicUrl(path);
  const { data, error } = await supabase
    .from("app_settings")
    .update({
      anthem_url: pub.publicUrl,
      anthem_path: path,
      anthem_name: file.name,
      anthem_bytes: file.size,
      anthem_duration_ms: durationMs,
      anthem_uploaded_at: new Date().toISOString(),
      anthem_started_at: null,
    })
    .eq("id", 1)
    .select(COLUMNS)
    .single();
  if (error) throw error;

  if (previousPath && previousPath !== path) {
    await supabase.storage.from("anthem").remove([previousPath]);
  }
  return fromRow(data as unknown as Row);
}

/** Start a play at `at` (epoch ms), or stop one with null. */
export async function setAnthemStartedAt(at: number | null): Promise<void> {
  const { error } = await supabase
    .from("app_settings")
    .update({ anthem_started_at: at === null ? null : new Date(at).toISOString() })
    .eq("id", 1);
  if (error) throw error;
}

/** Read a video file's length in the browser before uploading it. */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (ms: number | null) => {
      URL.revokeObjectURL(url);
      resolve(ms);
    };
    v.onloadedmetadata = () =>
      done(Number.isFinite(v.duration) ? Math.round(v.duration * 1000) : null);
    v.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    v.src = url;
  });
}
