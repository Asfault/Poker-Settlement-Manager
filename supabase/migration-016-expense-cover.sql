-- ============================================================
--  Migration 016 — "someone eats free" on expenses
--  Run in the Supabase SQL Editor. Safe to re-run.
--
--  The host can mark one person's share of an expense as covered by the
--  table. Their share becomes zero and the amount is spread over the
--  others when the expense is SAVED — so the shares in
--  session_expense_shares are already final and the ledger is still
--  zero-sum by construction. These columns only record what was done,
--  so the expense can explain its shares and be reopened for editing.
--
--  All four are null together (no cover) or set together.
--  No new table, so no new grants.
-- ============================================================

alter table session_expenses
  add column if not exists covered_player_id uuid
    references players(id) on delete restrict,
  -- Their share before it was covered.
  add column if not exists covered_amount integer,
  -- What was added to each other share; leftover rupees go to the payer.
  add column if not exists cover_each integer,
  -- 'table' = everyone at the table, 'sharers' = only those who ordered.
  add column if not exists cover_spread text;

alter table session_expenses
  drop constraint if exists session_expenses_cover_check;
alter table session_expenses
  add constraint session_expenses_cover_check check (
    (covered_player_id is null and covered_amount is null
       and cover_each is null and cover_spread is null)
    or
    (covered_player_id is not null and covered_amount > 0
       and cover_each >= 0 and cover_spread in ('table', 'sharers'))
  );

-- Sanity check after running:
-- select label, covered_player_id, covered_amount, cover_each, cover_spread
-- from session_expenses where covered_player_id is not null;
