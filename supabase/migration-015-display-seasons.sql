-- ============================================================
--  Migration 015 — season settings in the display payload
--  Run in the Supabase SQL Editor. Safe to re-run.
--
--  The TV's filler cards now include last season — its champion, final
--  top three and records. Naming the champion has to follow the same rule
--  as the host and shared pages, which needs:
--
--    seasons_start_from   sessions before it belong to no season
--    season_meta          no_winner flag (and custom names, unused here)
--    season_exclusions    disqualifications
--
--  The board uses exclusions only to decide the champion. It never shows
--  who was disqualified or why — same as the shared page.
--
--  Everything else about the function is unchanged from migration 011.
--  No new tables, so no grants needed.
-- ============================================================

create or replace function display_payload(pw text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  live_session jsonb;
  history jsonb;
  seasons_from date;
  meta jsonb;
  exclusions jsonb;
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

  select coalesce(jsonb_agg(y order by y.started_at desc), '[]'::jsonb)
  into history
  from (
    select
      s.id,
      s.started_at,
      s.ended_at,
      s.is_backfill,
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'player_id', sp.player_id,
              'name', pl.name,
              'nickname', pl.nickname,
              'photo_url', pl.photo_url,
              'character_url', pl.character_url,
              'is_active', pl.is_active,
              'total_buy_in', coalesce(
                (select sum(b.amount) from buy_ins b
                 where b.session_player_id = sp.id), 0
              ),
              'chips_left', coalesce(sp.chips_left, 0),
              'buy_in_count', (
                select count(*) from buy_ins b
                where b.session_player_id = sp.id
              ),
              -- When each buy-in landed, oldest first (migration 011).
              'buy_in_times', coalesce(
                (
                  select jsonb_agg(b.created_at order by b.created_at)
                  from buy_ins b
                  where b.session_player_id = sp.id
                ), '[]'::jsonb
              )
            )
            order by sp.position, pl.name
          )
          from session_players sp
          join players pl on pl.id = sp.player_id
          where sp.session_id = s.id
        ), '[]'::jsonb
      ) as players
    from sessions s
    where s.status = 'complete'
  ) y;

  -- New in 015: season settings, for last season's champion.
  select a.seasons_start_from into seasons_from
  from app_settings a where a.id = 1;

  select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) into meta
  from season_meta m;

  select coalesce(
    jsonb_agg(jsonb_build_object('season_id', e.season_id, 'player_id', e.player_id)),
    '[]'::jsonb
  ) into exclusions
  from season_exclusions e;

  return jsonb_build_object(
    'ok', true,
    'live', live_session,
    'history', history,
    'server_time', now(),
    'seasons_start_from', seasons_from,
    'season_meta', meta,
    'season_exclusions', exclusions
  );
end;
$$;

revoke all on function display_payload(text) from public;
grant execute on function display_payload(text) to anon, authenticated;
