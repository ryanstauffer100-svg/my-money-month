// SUGGESTED AMOUNTS
//
// 1. Savings target = your chosen % (5, 10 or 20) of money left after bills, rounded down.
// 2. Each jar's suggestion = its average spending over the last 3 recorded months
//    (matched by the jar's id, so renaming a jar keeps its history).
//    A jar with no history keeps the amount you typed, unchanged.
// 3. If money is short, the order of priority is: needs, then savings, then wants.
//    Wants with history are trimmed first (all by the same proportion), then savings.
//    Needs are never trimmed; if they alone cost more than you have, you get a warning.
// 4. With no history at all, only the savings amount is suggested.

import { setJarPlan, setSavingsGoal, summarize, visibleJars } from './budget';
import { Cents, sumCents } from './money';
import type { BudgetState, SavingsPercent } from './types';

/** How many past months the averages use. */
export const SUGGESTION_MONTHS = 3;

export interface JarSuggestion {
  jarId: string;
  need: boolean;
  /** What the jar would get with plenty of money: its average, or your amount if it has no history. */
  wanted: Cents;
  /** What is actually suggested after fitting everything into your money. */
  amount: Cents;
  basis: 'history' | 'yours';
  /** How many of the last 3 months had this jar. */
  monthsUsed: number;
}

export type Suggestion =
  | { status: 'no-income' }
  | { status: 'no-percent' }
  | {
      status: 'ok' | 'needs-too-big';
      /** Money in − bills */
      afterBills: Cents;
      percent: SavingsPercent;
      savingsTarget: Cents;
      savings: Cents;
      /** False when there are no past months yet: only savings is suggested. */
      hasHistory: boolean;
      jars: JarSuggestion[];
      needsTotal: Cents;
      /** For 'needs-too-big': how much more the needs cost than you have. */
      shortBy: Cents;
      wantsTrimmed: boolean;
      savingsTrimmed: boolean;
      /** Money not given to anything (from rounding down, or plenty of money). */
      free: Cents;
    };

export function suggestAmounts(state: BudgetState): Suggestion {
  // The date only affects per-day numbers, which aren't used here.
  const { moneyIn, bills } = summarize(state, new Date());
  if (moneyIn === 0) return { status: 'no-income' };
  if (state.savingsPercent === null) return { status: 'no-percent' };

  const percent = state.savingsPercent;
  const afterBills = moneyIn - bills;
  const savingsTarget = Math.floor((Math.max(0, afterBills) * percent) / 100);
  const recent = state.history.slice(0, SUGGESTION_MONTHS);
  const hasHistory = recent.length > 0;

  if (!hasHistory) {
    const savings = Math.min(savingsTarget, Math.max(0, afterBills));
    return {
      status: 'ok', afterBills, percent, savingsTarget, savings, hasHistory, jars: [], needsTotal: 0, shortBy: 0,
      wantsTrimmed: false, savingsTrimmed: savings < savingsTarget, free: Math.max(0, afterBills) - savings,
    };
  }

  // What each jar would get: its average over the months it appears in, or your own amount.
  const base = visibleJars(state).map((jar) => {
    const months = recent.map((r) => r.jars.find((j) => j.id === jar.id)).filter((j) => j !== undefined);
    const average = months.length ? Math.round(sumCents(months.map((j) => j.spent)) / months.length) : null;
    return {
      jarId: jar.id,
      need: jar.need,
      wanted: average ?? jar.planned,
      basis: average === null ? ('yours' as const) : ('history' as const),
      monthsUsed: months.length,
    };
  });

  const needsTotal = sumCents(base.filter((j) => j.need).map((j) => j.wanted));
  // Wants you typed yourself (no history) are kept as they are; only wants with history get trimmed.
  const isTrimmable = (j: (typeof base)[number]) => !j.need && j.basis === 'history';
  const keptWants = sumCents(base.filter((j) => !j.need && !isTrimmable(j)).map((j) => j.wanted));
  const wantsTotal = sumCents(base.filter(isTrimmable).map((j) => j.wanted));
  const room = afterBills - needsTotal; // what's left after needs

  if (room < 0) {
    // Needs alone cost more than you have: keep needs, nothing for savings or wants.
    return {
      status: 'needs-too-big', afterBills, percent, savingsTarget, savings: 0, hasHistory,
      jars: base.map((j) => ({ ...j, amount: isTrimmable(j) ? 0 : j.wanted })),
      needsTotal, shortBy: -room, wantsTrimmed: wantsTotal > 0, savingsTrimmed: savingsTarget > 0, free: 0,
    };
  }

  // Savings come before wants.
  const savings = Math.max(0, Math.min(savingsTarget, room - keptWants));
  const forWants = Math.max(0, room - keptWants - savings);
  const wantsTrimmed = wantsTotal > forWants;
  const jars = base.map((j) => {
    if (!isTrimmable(j) || !wantsTrimmed) return { ...j, amount: j.wanted };
    // Shrink every want by the same proportion, rounding down so the total never goes over.
    return { ...j, amount: Math.floor((j.wanted * forWants) / wantsTotal) };
  });
  const free = afterBills - needsTotal - savings - sumCents(jars.filter((j) => !j.need).map((j) => j.amount));

  return {
    status: 'ok', afterBills, percent, savingsTarget, savings, hasHistory, jars, needsTotal, shortBy: 0,
    wantsTrimmed, savingsTrimmed: savings < savingsTarget, free,
  };
}

/**
 * "Use these amounts": copies the suggestion into the savings goal and the jars that have
 * history. Jars without history keep your amount. Everything stays editable.
 */
export function applySuggestion(state: BudgetState, suggestion: Suggestion): BudgetState {
  if (suggestion.status !== 'ok' && suggestion.status !== 'needs-too-big') return state;
  let next = setSavingsGoal(state, suggestion.savings);
  for (const j of suggestion.jars) if (j.basis === 'history') next = setJarPlan(next, j.jarId, j.amount);
  return next;
}
