// The new-month reset. Called whenever the app opens or comes back to the front.

import { monthKey } from './dates';
import { summarize } from './budget';
import { goalsAddedIn } from './goals';
import type { BudgetState, MonthRecord } from './types';

/** How many past months to keep (5 years). */
export const HISTORY_LIMIT = 60;

/**
 * If the calendar has moved into a new month since the data was last used:
 *  1. save a snapshot of the old month to History,
 *  2. set every jar's "spent" back to $0 and drop jars removed during the month,
 *  3. clear Undo.
 * Income, bills, the savings goal and each jar's planned amount carry over.
 *
 * If the phone's date moved backward (e.g. the clock was changed), nothing is
 * touched, so no data can be lost.
 */
export function startNewMonthIfNeeded(state: BudgetState, today: Date): { state: BudgetState; changed: boolean } {
  const current = monthKey(today);
  if (current <= state.month) return { state, changed: false };

  const record = makeMonthRecord(state);
  // Only remember months where the user actually set something up or spent something.
  const worthKeeping = state.items.length > 0 || record.spent > 0;

  return {
    changed: true,
    state: {
      ...state,
      month: current,
      jars: state.jars.filter((j) => !j.removed).map((j) => ({ ...j, spent: 0 })),
      lastSpend: null,
      history: worthKeeping ? [record, ...state.history].slice(0, HISTORY_LIMIT) : state.history,
    },
  };
}

export function makeMonthRecord(state: BudgetState): MonthRecord {
  // The date passed here only affects the per-day number, which isn't saved.
  const s = summarize(state, new Date(2000, 0, 1));
  const saved = s.moneyIn - s.bills - s.spent;
  return {
    month: state.month,
    moneyIn: s.moneyIn,
    bills: s.bills,
    savingsGoal: s.savingsGoal,
    spent: s.spent,
    saved,
    extraSaved: Math.max(0, saved - s.savingsGoal),
    goalMet: saved >= s.savingsGoal,
    goalsAdded: goalsAddedIn(state.goals, state.month),
    // Removed jars are only still here if money was spent from them, so keep them all.
    jars: state.jars.map((j) => ({ id: j.id, name: j.name, emoji: j.emoji, planned: j.planned, spent: j.spent })),
  };
}
