-- ============================================================
--  Migration 018 — the clock button
--  Run in the Supabase SQL Editor. Safe to re-run.
--
--  A wireless button on the table starts the 30-second shot clock without
--  anyone reaching for a phone. An ESP32 hears the button and calls
--  /api/clock-button, which calls clock_button() below.
--
--  The button proves itself with a long random secret. Only its SHA-256
--  fingerprint is stored here (and in this public repo); the secret itself
--  lives only in the ESP32's local settings file. Change it by generating a
--  new secret, putting its sha256 hex below, re-running, and re-flashing.
--
--  One press toggles, like the host's own button: start the clock, or stop
--  it if one is still counting. The start time is the server's now(), so
--  the TV (which counts against server_time) is exact. No live game means
--  nothing happens.
-- ============================================================

alter table app_settings
  add column if not exists clock_button_hash text;

update app_settings
  set clock_button_hash = 'b0c92b2f60c8cda52a3fef43775f77377f97a4afb6d7fb4630a89ec02b57247f'
  where id = 1;

create or replace function clock_button(secret text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  expected text;
  live record;
begin
  select clock_button_hash into expected from app_settings where id = 1;
  if expected is null
     or secret is null
     or encode(sha256(convert_to(secret, 'UTF8')), 'hex') <> expected then
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;

  select id, clock_started_at into live
  from sessions
  where status = 'live'
  order by started_at desc
  limit 1;

  if not found then
    return jsonb_build_object('ok', true, 'action', 'no_session');
  end if;

  -- 30s = SHOT_CLOCK_SECONDS in lib/db/display.ts
  if live.clock_started_at is not null
     and live.clock_started_at > now() - interval '30 seconds' then
    update sessions set clock_started_at = null where id = live.id;
    return jsonb_build_object('ok', true, 'action', 'stopped');
  end if;

  update sessions set clock_started_at = now() where id = live.id;
  return jsonb_build_object('ok', true, 'action', 'started');
end;
$$;

revoke all on function clock_button(text) from public;
grant execute on function clock_button(text) to anon, authenticated;
