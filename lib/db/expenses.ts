"use client";

import { supabase } from "@/lib/supabase";
import type {
  ExpenseCover,
  ExpenseShare,
  SessionExpense,
} from "@/lib/expenses";

/**
 * Session expenses. Host-only, like every other table here — expenses never
 * reach the display board or the shared stats link.
 *
 * An expense is written as a row plus its shares. There's no total to keep in
 * sync, so the only way to change an amount is to change a share.
 */

interface RawShare {
  player_id: string;
  amount: number;
}

interface RawExpense {
  id: string;
  label: string;
  payer_player_id: string;
  created_at: string;
  // Migration 016. Null on every expense with no cover.
  covered_player_id?: string | null;
  covered_amount?: number | null;
  cover_each?: number | null;
  cover_spread?: "table" | "sharers" | null;
  session_expense_shares: RawShare[] | null;
}

function mapCover(raw: RawExpense): ExpenseCover | null {
  if (!raw.covered_player_id || !raw.covered_amount) return null;
  return {
    playerId: raw.covered_player_id,
    amount: raw.covered_amount,
    each: raw.cover_each ?? 0,
    spread: raw.cover_spread ?? "table",
  };
}

/** The four cover columns, all null when there's no cover. */
function coverColumns(cover: ExpenseCover | null | undefined) {
  return {
    covered_player_id: cover?.playerId ?? null,
    covered_amount: cover ? Math.round(cover.amount) : null,
    cover_each: cover ? Math.round(cover.each) : null,
    cover_spread: cover?.spread ?? null,
  };
}

function mapExpense(raw: RawExpense): SessionExpense {
  return {
    id: raw.id,
    label: raw.label,
    payerPlayerId: raw.payer_player_id,
    shares: (raw.session_expense_shares ?? []).map((s) => ({
      playerId: s.player_id,
      amount: s.amount,
    })),
    cover: mapCover(raw),
  };
}

export async function listExpenses(
  sessionId: string,
): Promise<SessionExpense[]> {
  const { data, error } = await supabase
    .from("session_expenses")
    .select("*, session_expense_shares(player_id, amount)")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as RawExpense[]).map(mapExpense);
}

export async function createExpense(input: {
  sessionId: string;
  label: string;
  payerPlayerId: string;
  shares: ExpenseShare[];
  cover?: ExpenseCover | null;
}): Promise<string> {
  const shares = input.shares.filter((s) => s.amount > 0);
  if (shares.length === 0) {
    throw new Error("An expense needs at least one person to owe something.");
  }

  const { data, error } = await supabase
    .from("session_expenses")
    .insert({
      session_id: input.sessionId,
      label: input.label.trim() || "Expense",
      payer_player_id: input.payerPlayerId,
      ...coverColumns(input.cover),
    })
    .select()
    .single();
  if (error) throw error;

  const expenseId = (data as { id: string }).id;

  const { error: shareErr } = await supabase
    .from("session_expense_shares")
    .insert(
      shares.map((s) => ({
        expense_id: expenseId,
        player_id: s.playerId,
        amount: Math.round(s.amount),
      })),
    );
  if (shareErr) {
    // Don't leave a headless expense behind if the shares failed.
    await supabase.from("session_expenses").delete().eq("id", expenseId);
    throw shareErr;
  }

  return expenseId;
}

export async function updateExpense(input: {
  expenseId: string;
  label: string;
  payerPlayerId: string;
  shares: ExpenseShare[];
  cover?: ExpenseCover | null;
}): Promise<void> {
  const shares = input.shares.filter((s) => s.amount > 0);
  if (shares.length === 0) {
    throw new Error("An expense needs at least one person to owe something.");
  }

  const { error } = await supabase
    .from("session_expenses")
    .update({
      label: input.label.trim() || "Expense",
      payer_player_id: input.payerPlayerId,
      ...coverColumns(input.cover),
    })
    .eq("id", input.expenseId);
  if (error) throw error;

  // Replace the shares wholesale — simpler than diffing, and the set is tiny.
  const { error: delErr } = await supabase
    .from("session_expense_shares")
    .delete()
    .eq("expense_id", input.expenseId);
  if (delErr) throw delErr;

  const { error: insErr } = await supabase
    .from("session_expense_shares")
    .insert(
      shares.map((s) => ({
        expense_id: input.expenseId,
        player_id: s.playerId,
        amount: Math.round(s.amount),
      })),
    );
  if (insErr) throw insErr;
}

export async function deleteExpense(expenseId: string): Promise<void> {
  // Shares cascade.
  const { error } = await supabase
    .from("session_expenses")
    .delete()
    .eq("id", expenseId);
  if (error) throw error;
}
