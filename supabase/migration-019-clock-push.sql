-- ============================================================
--  Migration 019 — the clock reaches the TV at once
--  Run in the Supabase SQL Editor. Safe to re-run.
--
--  1. A nudge. Whenever a session's clock starts or stops — from the table
--     button or the host's phone — the database broadcasts a "clock" event
--     on the Realtime channel `display-clock`. The TV listens, and on a
--     nudge it fetches display_live straight away instead of waiting for
--     its next once-a-second poll.
--
--     The nudge carries no data and the TV trusts none: it only triggers
--     the normal password-checked fetch. So anyone able to send to the
--     channel can at most make the TV poll early. A failed nudge never
--     blocks the clock — the TV's poll still picks it up within a second.
--
--     Needs Realtime's public channels allowed (Dashboard → Realtime →
--     Settings → "Allow public access"). If it's off, nothing breaks; the
--     TV just keeps polling as before.
--
--  2. A ping for the button's keep-warm. The ESP32 calls
--     GET /api/clock-button every 25 s; that calls clock_button_ping(), so
--     the whole path — button → Vercel → Supabase — stays warm, not just
--     the button's connection to Vercel.
-- ============================================================

create or replace function notify_clock_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform realtime.send(
      jsonb_build_object('at', now()),
      'clock',          -- event
      'display-clock',  -- topic
      false             -- public channel
    );
  exception when others then
    null;  -- never let the nudge block the clock itself
  end;
  return new;
end;
$$;

drop trigger if exists sessions_clock_nudge on sessions;
create trigger sessions_clock_nudge
  after update of clock_started_at on sessions
  for each row
  when (old.clock_started_at is distinct from new.clock_started_at)
  execute function notify_clock_change();

create or replace function clock_button_ping()
returns boolean
language sql
stable
as $$ select true $$;

revoke all on function clock_button_ping() from public;
grant execute on function clock_button_ping() to anon, authenticated;
