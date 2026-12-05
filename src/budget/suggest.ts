// SUGGESTED AMOUNTS
//
// General rules (the "✨ Suggested amounts" card):
// 1. Savings target = your chosen % (5, 10 or 20) of money left after bills, rounded down.
// 2. Each jar's suggestion = its average spending over up to 3 recorded months
//    (matched by the jar's id, so renaming a jar keeps its history).
//    A jar with no history keeps the amount you typed, unchanged. Other jars are never guessed.
// 3. If money is short, the order of priority is: needs, then savings, then wants.
//    Wants with history are trimmed first (all by the same proportion), then savings.
//    If needs alone cost more than you have, you get a warning.
//
// Food and gas (shown on those jars, and used by the card too):
// A. Start from the jar's average over up to 3 recorded months.
// B. Move it by HALF of the % change in money after bills since those months,
//    capped at 25% either way.
// C. If all needs together cost more than money after bills, lower food and gas
//    by the same proportion so they fit.
// D. With no history: a starting guess of 25% (food) or 10% (gas) of the money
//    left after bills and savings.

import { setJarPlan, setSavingsGoal, summarize, visibleJars } from './budget';
import { Cents, sumCents } from './money';
import type { BudgetState, Jar, JarKind, SavingsPercent } from './types';

/** How many past months the averages use. */
export const SUGGESTION_MONTHS = 3;
/** Starting guesses with no history: % of money after bills and savings. */
export const STARTING_SHARE: Record<JarKind, number> = { food: 25, gas: 10 };
/** The income adjustment for food and gas can't move the amount more than this % either way. */
export const MAX_ADJUST_PERCENT = 25;

// ---------- shared pieces ----------

interface JarHistory {
  /** Average spent, rounded to the cent. null if the jar has no recorded months. */
  average: Cents | null;
  /** Average money after bills in those same months. */
  pastAfterBills: Cents | null;
  monthsUsed: number;
}

function jarHistory(state: BudgetState, jar: Jar): JarHistory {
  const records = state.history
    .slice(0, SUGGESTION_MONTHS)
    .map((r) => ({ r, j: r.jars.find((j) => j.id === jar.id) }))
    .filter((x) => x.j !== undefined);
  if (records.length === 0) return { average: null, pastAfterBills: null, monthsUsed: 0 };
  const n = records.length;
  return {
    average: Math.round(sumCents(records.map((x) => x.j!.spent)) / n),
    pastAfterBills: Math.round(sumCents(records.map((x) => x.r.moneyIn - x.r.bills)) / n),
    monthsUsed: n,
  };
}

function moneyAfterBills(state: BudgetState): { moneyIn: Cents; afterBills: Cents } {
  const { moneyIn, bills } = summarize(state, new Date());
  return { moneyIn, afterBills: moneyIn - bills };
}

function savingsTargetFor(afterBills: Cents, percent: SavingsPercent): Cents {
  return Math.floor((Math.max(0, afterBills) * percent) / 100);
}

// ---------- food and gas ----------

export interface EssentialSuggestion {
  jarId: string;
  kind: JarKind;
  need: boolean;
  /** The suggested amount, after every step. */
  amount: Cents;
  basis: 'history' | 'guess';
  monthsUsed: number;
  // history steps
  average: Cents | null;
  pastAfterBills: Cents | null;
  /** % change in money after bills since those months (e.g. 10.5). */
  changePercent: number | null;
  /** The adjustment actually used: half the change, capped at ±25% (e.g. 5.2). */
  adjustPercent: number | null;
  capped: boolean;
  // guess steps
  /** Money after bills and savings that the guess is a share of. */
  guessFrom: Cents | null;
  /** Where the savings part of the guess came from. */
  savingsUsed: { amount: Cents; percent: SavingsPercent | null } | null;
  /** How much was taken off so that all needs fit. */
  lowered: Cents;
  afterBills: Cents;
}

/** Suggestions for the food and gas jars. Empty until there's money in. */
export function suggestEssentials(state: BudgetState): EssentialSuggestion[] {
  const { moneyIn, afterBills } = moneyAfterBills(state);
  if (moneyIn === 0) return [];
  const jars = visibleJars(state);

  const savingsUsed = state.savingsPercent !== null
    ? { amount: savingsTargetFor(afterBills, state.savingsPercent), percent: state.savingsPercent }
    : { amount: state.savingsGoal, percent: null };

  const raw = jars
    .filter((j): j is Jar & { kind: JarKind } => j.kind !== null)
    .map((jar): EssentialSuggestion => {
      const h = jarHistory(state, jar);
      const common = { jarId: jar.id, kind: jar.kind, need: jar.need, monthsUsed: h.monthsUsed, lowered: 0, afterBills };
      if (h.average !== null) {
        // B. Half the % change in money after bills, capped at ±25%.
        let delta = 0;
        let changePercent: number | null = null;
        let capped = false;
        if (h.pastAfterBills !== null && h.pastAfterBills > 0) {
          const change = afterBills - h.pastAfterBills;
          changePercent = Math.round((change / h.pastAfterBills) * 1000) / 10;
          delta = Math.round((h.average * change) / (2 * h.pastAfterBills));
          const cap = Math.floor((h.average * MAX_ADJUST_PERCENT) / 100);
          if (Math.abs(delta) > cap) {
            delta = Math.sign(delta) * cap;
            capped = true;
          }
        }
        return {
          ...common, basis: 'history', amount: h.average + delta, average: h.average, pastAfterBills: h.pastAfterBills,
          changePercent, adjustPercent: h.average > 0 ? Math.round((delta / h.average) * 1000) / 10 : 0, capped,
          guessFrom: null, savingsUsed: null,
        };
      }
      // D. No history: a starting guess.
      const guessFrom = Math.max(0, afterBills - savingsUsed.amount);
      return {
        ...common, basis: 'guess', amount: Math.floor((guessFrom * STARTING_SHARE[jar.kind]) / 100),
        average: null, pastAfterBills: null, changePercent: null, adjustPercent: null, capped: false,
        guessFrom, savingsUsed,
      };
    });

  // C. If all needs cost more than money after bills, lower food and gas (the needs ones) to fit.
  const otherNeeds = sumCents(
    jars.filter((j) => j.need && j.kind === null).map((j) => jarHistory(state, j).average ?? j.planned),
  );
  const essentialNeeds = sumCents(raw.filter((e) => e.need).map((e) => e.amount));
  if (essentialNeeds > 0 && otherNeeds + essentialNeeds > afterBills) {
    const room = Math.max(0, afterBills - otherNeeds);
    return raw.map((e) => {
      if (!e.need) return e;
      const fitted = Math.floor((e.amount * room) / essentialNeeds);
      return { ...e, amount: fitted, lowered: e.amount - fitted };
    });
  }
  return raw;
}

/** "Use this" on a food or gas jar. */
export function applyEssential(state: BudgetState, e: EssentialSuggestion): BudgetState {
  return setJarPlan(state, e.jarId, e.amount);
}

// ---------- the whole plan ----------

export interface JarSuggestion {
  jarId: string;
  need: boolean;
  /** What the jar would get with plenty of money. */
  wanted: Cents;
  /** What is actually suggested after fitting everything into your money. */
  amount: Cents;
  /** history = average; smart = food/gas rules with history; guess = food/gas starting guess; yours = kept as typed */
  basis: 'history' | 'smart' | 'guess' | 'yours';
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
      /** False when there are no past months yet: only savings, food and gas are suggested. */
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
  const { moneyIn, afterBills } = moneyAfterBills(state);
  if (moneyIn === 0) return { status: 'no-income' };
  if (state.savingsPercent === null) return { status: 'no-percent' };

  const percent = state.savingsPercent;
  const savingsTarget = savingsTargetFor(afterBills, percent);
  const hasHistory = state.history.length > 0;
  const essentials = new Map(suggestEssentials(state).map((e) => [e.jarId, e]));

  // What each jar would get. With no history, only food and gas (never guess other jars).
  const base = visibleJars(state)
    .filter((jar) => hasHistory || essentials.has(jar.id))
    .map((jar) => {
      const e = essentials.get(jar.id);
      if (e) {
        const basis = e.basis === 'guess' ? ('guess' as const) : ('smart' as const);
        return { jarId: jar.id, need: jar.need, wanted: e.amount, basis, monthsUsed: e.monthsUsed };
      }
      const h = jarHistory(state, jar);
      return {
        jarId: jar.id,
        need: jar.need,
        wanted: h.average ?? jar.planned,
        basis: h.average === null ? ('yours' as const) : ('history' as const),
        monthsUsed: h.monthsUsed,
      };
    });

  const needsTotal = sumCents(base.filter((j) => j.need).map((j) => j.wanted));
  // Wants you typed yourself are kept as they are; the others can be trimmed.
  const isTrimmable = (j: (typeof base)[number]) => !j.need && j.basis !== 'yours';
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
 * "Use these amounts": copies the suggestion into the savings goal and jars.
 * Jars kept "as typed" are left alone. Everything stays editable.
 */
export function applySuggestion(state: BudgetState, suggestion: Suggestion): BudgetState {
  if (suggestion.status !== 'ok' && suggestion.status !== 'needs-too-big') return state;
  let next = setSavingsGoal(state, suggestion.savings);
  for (const j of suggestion.jars) if (j.basis !== 'yours') next = setJarPlan(next, j.jarId, j.amount);
  return next;
}
