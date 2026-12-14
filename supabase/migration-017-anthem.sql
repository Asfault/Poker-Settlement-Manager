-- ============================================================
--  Migration 017 — the champion's anthem on the TV
--  Run in the Supabase SQL Editor. Safe to re-run.
--
--  The host uploads one video (Host → Display) and taps "Play anthem"
--  on the live session or "Play on TV" on the Display page. The TV plays
--  it full screen with sound.
--
--  Lives on app_settings rather than sessions so it can be played (and
--  the sound tested) with no game running.
--
--  Only the START TIME of a play is stored, like the shot clock. The TV
--  plays any start it hasn't seen yet, if it sees it within a few seconds.
--  Stopping early just nulls it.
--
--  On trial — rollback point is commit 9035a51. To remove: drop these
--  columns, delete the 'anthem' bucket, and re-run migration 012 to put
--  display_live back as it was.
-- ============================================================

alter table app_settings
  add column if not exists anthem_url         text,
  add column if not exists anthem_path        text,
  add column if not exists anthem_name        text,
  add column if not exists anthem_bytes       bigint,
  add column if not exists anthem_duration_ms integer,
  add column if not exists anthem_uploaded_at timestamptz,
  add column if not exists anthem_started_at  timestamptz;

-- ---------- Storage: one public bucket for the video ----------
-- 50 MB is the Supabase free plan's per-file ceiling. MP4 only — it's
-- what the Fire TV Stick decodes in hardware.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anthem', 'anthem', true, 52428800, array['video/mp4'])
on conflict (id) do update
  set public = true,
      file_size_limit = 52428800,
      allowed_mime_types = array['video/mp4'];

drop policy if exists "public read anthem" on storage.objects;
create policy "public read anthem" on storage.objects
  for select to public using (bucket_id = 'anthem');

drop policy if exists "authenticated write anthem" on storage.objects;
create policy "authenticated write anthem" on storage.objects
  for insert to authenticated with check (bucket_id = 'anthem');

drop policy if exists "authenticated update anthem" on storage.objects;
create policy "authenticated update anthem" on storage.objects
  for update to authenticated using (bucket_id = 'anthem');

drop policy if exists "authenticated delete anthem" on storage.objects;
create policy "authenticated delete anthem" on storage.objects
  for delete to authenticated using (bucket_id = 'anthem');

-- ---------- Expose it to the display ----------
-- Same as migration 012's display_live, plus an `anthem` object.

create or replace function display_live(pw text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  live_session jsonb;
  anthem jsonb;
begin
  if not display_password_ok(pw) then
    return jsonb_build_object('ok', false);
  end if;

  select to_jsonb(x) into live_session
  from (
    select
      s.id,
      s.started_at,
      s.status,
      s.house_fee_per_player,
      s.host_player_id,
      s.clock_started_at,
      coalesce(
        (
          select jsonb_agg(p order by p.position, p.name)
          from (
            select
              sp.position,
              sp.player_id,
              pl.name,
              pl.nickname,
              pl.photo_url,
              pl.character_url,
              coalesce(
                (select sum(b.amount) from buy_ins b
                 where b.session_player_id = sp.id), 0
              ) as total_buy_in,
              coalesce(
                (
                  select jsonb_agg(
                    jsonb_build_object('amount', b.amount, 'at', b.created_at)
                    order by b.created_at
                  )
                  from buy_ins b where b.session_player_id = sp.id
                ), '[]'::jsonb
              ) as buy_ins
            from session_players sp
            join players pl on pl.id = sp.player_id
            where sp.session_id = s.id
          ) p
        ), '[]'::jsonb
      ) as players
    from sessions s
    where s.status in ('live', 'tally')
    order by s.started_at desc
    limit 1
  ) x;

  select case when a.anthem_url is null then null else jsonb_build_object(
    'url', a.anthem_url,
    'duration_ms', a.anthem_duration_ms,
    'started_at', a.anthem_started_at
  ) end
  into anthem
  from app_settings a where a.id = 1;

  return jsonb_build_object(
    'ok', true,
    'live', live_session,
    'completed_count', (select count(*) from sessions where status = 'complete'),
    'server_time', now(),
    'anthem', anthem
  );
end;
$$;

revoke all on function display_live(text) from public;
grant execute on function display_live(text) to anon, authenticated;
