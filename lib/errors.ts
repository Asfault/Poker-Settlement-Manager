/**
 * The message to show for a caught error.
 *
 * supabase-js returns errors as PLAIN OBJECTS ({ message, details, hint,
 * code }), not Error instances — and the db helpers `throw error` as-is. The
 * old `e instanceof Error ? e.message : "Could not save"` was therefore
 * always false for database errors and hid the real reason behind the
 * fallback (found December 2026, when expense saves failed with only
 * "Could not save").
 */
export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (e && typeof e === "object") {
    const o = e as { message?: unknown; details?: unknown; hint?: unknown };
    if (typeof o.message === "string" && o.message) {
      const extra = [o.details, o.hint]
        .filter((x): x is string => typeof x === "string" && x.length > 0)
        .join(" ");
      return extra ? `${o.message} — ${extra}` : o.message;
    }
  }
  if (typeof e === "string" && e) return e;
  return fallback;
}
