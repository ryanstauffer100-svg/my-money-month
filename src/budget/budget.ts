// The budget "brain". Every function here is PURE: it takes the current data
// and returns new data or numbers, without touching the screen or storage.
// That makes the math easy to test and easy to trust.

import { daysLeftInMonth, monthKey } from './dates';
import { goalsAddedIn } from './goals';
import { Cents, isCents, sumCents } from './money';
import type { BudgetState, Jar, MoneyItem, SavingsPercent } from './types';
import { cleanName, guessJarKind, makeId } from './util';

export { cleanName, makeId, NAME_MAX_LENGTH } from './util';


// ---------- Starting data ----------

export const DEFAULT_JARS: { name: string; emoji: string; need: boolean; kind: Jar['kind'] }[] = [
  { name: 'Groceries', emoji: '🥑', need: true, kind: 'food' },
  { name: 'Gas', emoji: '⛽', need: true, kind: 'gas' },
  { name: 'Shopping', emoji: '🛍️', need: false, kind: null },
  { name: 'Fun', emoji: '🎉', need: false, kind: null },
];

export function createInitialState(today: Date, newId: () => string = makeId): BudgetState {
  return {
    schemaVersion: 3,
    month: monthKey(today),
    items: [],
    savingsGoal: 0,
    savingsPercent: null,
    jars: DEFAULT_JARS.map((j) => ({ id: newId(), ...j, planned: 0, spent: 0, removed: false })),
    goals: [],
    lastSpend: null,
    history: [],
  };
}

// ---------- Calculations ----------

export interface Summary {
  moneyIn: Cents; // all paychecks, allowance and other income
  bills: Cents; // all bills
  savingsGoal: Cents;
  /** What you can spend this month: money in − bills − savings goal. */
  spendable: Cents;
  /** Total put into the (visible) jars. */
  planned: Cents;
  /** Total spent this month, including from jars removed this month. */
  spent: Cents;
  /** Money put into Saving-up-for goals this month (after anything taken out). */
  goalsAdded: Cents;
  /** The part of goalsAdded above the savings goal: this lowers left to spend. */
  goalsExtra: Cents;
  /** The big number: spendable − spent − goalsExtra. Negative means over. */
  leftToSpend: Cents;
  /** spendable − planned. Positive: still free to put in a jar. Negative: jars add up to too much. */
  unplanned: Cents;
  /** True when the jars add up to more than you have after bills and savings. */
  jarsTooBig: boolean;
  daysLeft: number;
  /** About how much you can spend per day, rounded DOWN to the cent so it never overstates. */
  perDay: Cents;
  /** False until the user adds any income or bill. */
  started: boolean;
}

export function summarize(state: BudgetState, today: Date): Summary {
  const moneyIn = sumCents(state.items.filter((i) => i.kind === 'income').map((i) => i.amount));
  const bills = sumCents(state.items.filter((i) => i.kind === 'bill').map((i) => i.amount));
  const spendable = moneyIn - bills - state.savingsGoal;
  const planned = sumCents(visibleJars(state).map((j) => j.planned));
  const spent = sumCents(state.jars.map((j) => j.spent));
  // Goal money first fills this month's savings goal (already set aside);
  // only the part above it comes out of spending money.
  const goalsAdded = goalsAddedIn(state.goals, state.month);
  const goalsExtra = Math.max(0, goalsAdded - state.savingsGoal);
  const leftToSpend = spendable - spent - goalsExtra;
  const unplanned = spendable - planned;
  const daysLeft = daysLeftInMonth(today);
  return {
    moneyIn,
    bills,
    savingsGoal: state.savingsGoal,
    spendable,
    planned,
    spent,
    goalsAdded,
    goalsExtra,
    leftToSpend,
    unplanned,
    jarsTooBig: unplanned < 0,
    daysLeft,
    perDay: leftToSpend > 0 ? Math.floor(leftToSpend / daysLeft) : 0,
    started: state.items.length > 0,
  };
}

export interface JarProgress {
  left: Cents; // planned − spent (negative when over)
  isOver: boolean;
  /** How full the progress bar is, from 0 to 1. */
  fill: number;
}

export function jarProgress(jar: Jar): JarProgress {
  const left = jar.planned - jar.spent;
  let fill = 0;
  if (jar.planned > 0) fill = Math.min(1, jar.spent / jar.planned);
  else if (jar.spent > 0) fill = 1; // spent from an empty jar: show it full (and red)
  return { left, isOver: left < 0, fill };
}

export function visibleJars(state: BudgetState): Jar[] {
  return state.jars.filter((j) => !j.removed);
}

// ---------- Spending ----------

/** The "Spent" button: adds the amount to the jar and remembers it for Undo. */
export function spend(state: BudgetState, jarId: string, amount: Cents): BudgetState {
  if (!isCents(amount) || amount === 0) return state;
  const jar = state.jars.find((j) => j.id === jarId && !j.removed);
  if (!jar) return state;
  return {
    ...state,
    jars: updateJar(state.jars, jarId, { spent: jar.spent + amount }),
    lastSpend: { jarId, amount },
  };
}

/** Undo the last "Spent" tap. Only the last one can be undone. */
export function undoLastSpend(state: BudgetState): BudgetState {
  const last = state.lastSpend;
  if (!last) return state;
  const jar = state.jars.find((j) => j.id === last.jarId);
  if (!jar) return { ...state, lastSpend: null };
  return {
    ...state,
    jars: updateJar(state.jars, jar.id, { spent: Math.max(0, jar.spent - last.amount) }),
    lastSpend: null,
  };
}

// ---------- Jars ----------

export function addJar(state: BudgetState, name: string, emoji: string, newId: () => string = makeId): BudgetState {
  const cleaned = cleanName(name) || 'New jar';
  const kind = guessJarKind(cleaned);
  // Only one food jar and one gas jar get the smart suggestion.
  const taken = kind !== null && state.jars.some((j) => j.kind === kind && !j.removed);
  const jar: Jar = {
    id: newId(), name: cleaned, emoji: emoji || '💖', planned: 0, spent: 0,
    need: kind !== null, kind: taken ? null : kind, removed: false,
  };
  return { ...state, jars: [...state.jars, jar] };
}

export function renameJar(state: BudgetState, jarId: string, name: string, emoji?: string): BudgetState {
  const cleaned = cleanName(name);
  if (!cleaned) return state;
  return { ...state, jars: updateJar(state.jars, jarId, emoji ? { name: cleaned, emoji } : { name: cleaned }) };
}

export function setJarPlan(state: BudgetState, jarId: string, planned: Cents): BudgetState {
  if (!isCents(planned)) return state;
  return { ...state, jars: updateJar(state.jars, jarId, { planned }) };
}

/** Mark a jar as a need (true) or a want (false). */
export function setJarNeed(state: BudgetState, jarId: string, need: boolean): BudgetState {
  return { ...state, jars: updateJar(state.jars, jarId, { need }) };
}

/**
 * Remove a jar. If money was already spent from it this month, it is only
 * hidden, so that spending still counts until the month ends.
 */
export function removeJar(state: BudgetState, jarId: string): BudgetState {
  const jar = state.jars.find((j) => j.id === jarId);
  if (!jar) return state;
  const jars =
    jar.spent > 0
      ? updateJar(state.jars, jarId, { removed: true, planned: 0 })
      : state.jars.filter((j) => j.id !== jarId);
  return { ...state, jars };
}

// ---------- Money in, bills and savings goal ----------

export function addItem(
  state: BudgetState,
  item: { name: string; kind: MoneyItem['kind']; amount: Cents },
  newId: () => string = makeId,
): BudgetState {
  const name = cleanName(item.name);
  if (!name || !isCents(item.amount) || item.amount === 0) return state;
  return { ...state, items: [...state.items, { id: newId(), name, kind: item.kind, amount: item.amount }] };
}

export function updateItem(state: BudgetState, id: string, changes: { name?: string; amount?: Cents }): BudgetState {
  const name = changes.name === undefined ? undefined : cleanName(changes.name);
  if (name === '' || (changes.amount !== undefined && (!isCents(changes.amount) || changes.amount === 0))) return state;
  return {
    ...state,
    items: state.items.map((i) =>
      i.id === id ? { ...i, ...(name ? { name } : {}), ...(changes.amount !== undefined ? { amount: changes.amount } : {}) } : i,
    ),
  };
}

export function removeItem(state: BudgetState, id: string): BudgetState {
  return { ...state, items: state.items.filter((i) => i.id !== id) };
}

export function setSavingsPercent(state: BudgetState, percent: SavingsPercent): BudgetState {
  return { ...state, savingsPercent: percent };
}

export function setSavingsGoal(state: BudgetState, goal: Cents): BudgetState {
  return isCents(goal) ? { ...state, savingsGoal: goal } : state;
}

// ---------- Helpers ----------

function updateJar(jars: Jar[], id: string, changes: Partial<Jar>): Jar[] {
  return jars.map((j) => (j.id === id ? { ...j, ...changes } : j));
}
