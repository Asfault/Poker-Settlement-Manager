/**
 * The clock button (migration 018). The ESP32 by the TV POSTs
 * {"secret": "..."} here when the table's button is pressed; this passes it
 * to clock_button(), which checks the secret and toggles the shot clock on
 * the live session.
 *
 * Edge runtime so it runs in the region nearest the button, not a US one —
 * every hop is felt between the press and the TV.
 */
export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  let secret = "";
  try {
    const body = (await req.json()) as { secret?: unknown };
    if (typeof body.secret === "string") secret = body.secret;
  } catch {
    // fall through to denied
  }
  if (!secret) return Response.json({ ok: false, reason: "denied" }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return Response.json({ ok: false, reason: "not_configured" }, { status: 500 });
  }

  const res = await fetch(`${url}/rest/v1/rpc/clock_button`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ secret }),
    cache: "no-store",
  });
  if (!res.ok) {
    return Response.json({ ok: false, reason: "upstream", status: res.status }, { status: 502 });
  }
  const result = (await res.json()) as { ok?: boolean };
  return Response.json(result, { status: result.ok ? 200 : 401 });
}

// Anything but POST gets nothing useful.
export function GET(): Response {
  return Response.json({ ok: false }, { status: 405 });
}
