// SAVING UP FOR: goals that fill up over several months (a car, a trip, perfume...).
//
// A goal stores every add (+) and take out (−) with its date. The saved amount,
// the progress bar and the line graph all come from that list, so they always agree.
//
// How goals affect "left to spend" (see summarize in budget.ts):
//  - Money added to goals this month first counts toward your monthly savings goal,
//    which is already set aside. Only the part ABOVE the savings goal lowers "left to spend".
//  - Taking money out does not add spending money back (it was probably spent on the goal).

import { cleanName, makeId } from './util';
import { dayKey, type MonthKey } from './dates';
import { Cents, isCents, sumCents } from './money';
import type { BudgetState, Goal } from './types';

// ---------- numbers ----------

/** Total saved in a goal: what was already saved, plus money added, minus money taken out. */
export function goalSaved(goal: Goal): Cents {
  return goal.startingSaved + sumCents(goal.moves.map((m) => m.amount));
}

export interface GoalProgress {
  saved: Cents;
  /** Still needed (0 once reached). */
  left: Cents;
  /** Progress bar fill, 0 to 1. */
  fill: number;
  reached: boolean;
  /** About how many months left at the monthly amount, rounded UP. null if no monthly amount. */
  monthsLeft: number | null;
}

export function goalProgress(goal: Goal): GoalProgress {
  const saved = goalSaved(goal);
  const left = Math.max(0, goal.target - saved);
  const reached = saved >= goal.target;
  return {
    saved,
    left,
    fill: goal.target > 0 ? Math.min(1, saved / goal.target) : 1,
    reached,
    monthsLeft: reached ? 0 : monthsToSave(left, goal.monthly),
  };
}

/** Months to save `left` at `perMonth`, rounded up (a part-month still counts as a month). */
export function monthsToSave(left: Cents, perMonth: Cents): number | null {
  if (left <= 0) return 0;
  if (perMonth <= 0) return null;
  return Math.ceil(left / perMonth);
}

/**
 * WHAT IF: if you saved `extra` more each month, how many months would it take,
 * and how many sooner is that?
 */
export function whatIf(goal: Goal, extra: Cents): { months: number | null; sooner: number | null } {
  const { left, reached } = goalProgress(goal);
  if (reached) return { months: 0, sooner: null };
  const now = monthsToSave(left, goal.monthly);
  const withExtra = monthsToSave(left, goal.monthly + extra);
  return { months: withExtra, sooner: now !== null && withExtra !== null ? now - withExtra : null };
}

/**
 * Money put into goals during a month, after anything taken out that month.
 * Never below $0: taking out money saved in earlier months doesn't create spending money.
 */
export function goalsAddedIn(goals: Goal[], month: MonthKey): Cents {
  const net = sumCents(goals.flatMap((g) => g.moves).filter((m) => m.day.startsWith(month)).map((m) => m.amount));
  return Math.max(0, net);
}

/**
 * Points for the line graph: the saved amount at the end of each day something changed,
 * starting with what was already saved on the day the goal was made, and ending today.
 */
export function goalSeries(goal: Goal, today: Date): { day: string; saved: Cents }[] {
  const points: { day: string; saved: Cents }[] = [{ day: goal.createdDay, saved: goal.startingSaved }];
  let total = goal.startingSaved;
  for (const move of goal.moves) {
    total += move.amount;
    const last = points[points.length - 1];
    if (last.day === move.day) last.saved = total;
    else points.push({ day: move.day, saved: total });
  }
  const todayKey = dayKey(today);
  if (points[points.length - 1].day < todayKey) points.push({ day: todayKey, saved: total });
  return points;
}

// ---------- changes ----------

export function addGoal(
  state: BudgetState,
  goal: { name: string; emoji: string; target: Cents; monthly: Cents; alreadySaved?: Cents },
  today: Date,
  newId: () => string = makeId,
): BudgetState {
  const name = cleanName(goal.name);
  const startingSaved = goal.alreadySaved ?? 0;
  if (!name || !isCents(goal.target) || goal.target === 0 || !isCents(goal.monthly) || !isCents(startingSaved)) return state;
  const created: Goal = {
    id: newId(),
    name,
    emoji: goal.emoji || '🎯',
    target: goal.target,
    monthly: goal.monthly,
    startingSaved,
    moves: [],
    createdDay: dayKey(today),
  };
  return { ...state, goals: [...state.goals, created] };
}

export function editGoal(
  state: BudgetState,
  id: string,
  changes: { name?: string; emoji?: string; target?: Cents; monthly?: Cents },
): BudgetState {
  const name = changes.name === undefined ? undefined : cleanName(changes.name);
  if (name === '') return state;
  if (changes.target !== undefined && (!isCents(changes.target) || changes.target === 0)) return state;
  if (changes.monthly !== undefined && !isCents(changes.monthly)) return state;
  return {
    ...state,
    goals: state.goals.map((g) =>
      g.id === id
        ? {
            ...g,
            ...(name ? { name } : {}),
            ...(changes.emoji ? { emoji: changes.emoji } : {}),
            ...(changes.target !== undefined ? { target: changes.target } : {}),
            ...(changes.monthly !== undefined ? { monthly: changes.monthly } : {}),
          }
        : g,
    ),
  };
}

export function removeGoal(state: BudgetState, id: string): BudgetState {
  return { ...state, goals: state.goals.filter((g) => g.id !== id) };
}

/** Add money to a goal. */
export function addToGoal(state: BudgetState, id: string, amount: Cents, today: Date): BudgetState {
  if (!isCents(amount) || amount === 0) return state;
  return moveMoney(state, id, amount, today);
}

/** Take money out of a goal (never more than is in it). */
export function takeFromGoal(state: BudgetState, id: string, amount: Cents, today: Date): BudgetState {
  const goal = state.goals.find((g) => g.id === id);
  if (!goal || !isCents(amount) || amount === 0) return state;
  const taken = Math.min(amount, goalSaved(goal));
  return taken > 0 ? moveMoney(state, id, -taken, today) : state;
}

function moveMoney(state: BudgetState, id: string, amount: number, today: Date): BudgetState {
  if (!state.goals.some((g) => g.id === id)) return state;
  const day = dayKey(today);
  return {
    ...state,
    goals: state.goals.map((g) => (g.id === id ? { ...g, moves: [...g.moves, { day, amount }] } : g)),
  };
}
