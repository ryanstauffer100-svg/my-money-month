// Saving and loading the budget on the phone. Nothing is sent anywhere:
// AsyncStorage is a small private storage area that only this app can read.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createInitialState, DEFAULT_JARS } from '../budget/budget';
import { guessJarKind } from '../budget/util';
import { isCents } from '../budget/money';
import type { BudgetState } from '../budget/types';

const KEY = 'my-money-month/budget';
const BACKUP_KEY = 'my-money-month/unreadable-backup';

export async function loadBudget(today: Date): Promise<BudgetState> {
  const raw = await AsyncStorage.getItem(KEY);
  const parsed = parseSavedBudget(raw);
  if (parsed) return parsed;
  // Saved data exists but can't be read: keep a copy instead of losing it.
  if (raw) await AsyncStorage.setItem(BACKUP_KEY, raw);
  return createInitialState(today);
}

export async function saveBudget(state: BudgetState): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
}

/**
 * Checks that saved text really is a valid budget, upgrading older formats first.
 * Returns null if it can't be read.
 */
export function parseSavedBudget(raw: string | null): BudgetState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const upgraded = upgradeV2toV3(upgradeV1toV2(data));
  return isBudgetState(upgraded) ? upgraded : null;
}

// ---------- upgrades between saved formats ----------

/**
 * Version 1 -> 2 (added suggested amounts and goals):
 *  - jars get a need/want flag (Groceries and Gas start as needs)
 *  - history jars get an id, matched by name to today's jars where possible
 *  - new: savingsPercent, goals, goalsAdded in history
 */
function upgradeV1toV2(data: unknown): unknown {
  if (!isObject(data) || data.schemaVersion !== 1) return data;
  const jars = Array.isArray(data.jars) ? data.jars : [];
  const defaultNeeds = DEFAULT_JARS.filter((j) => j.need).map((j) => j.name);
  const idForName = (name: unknown) =>
    jars.find((j) => isObject(j) && j.name === name && isText(j.id))?.id ?? `old-${String(name)}`;
  return {
    ...data,
    schemaVersion: 2,
    savingsPercent: null,
    goals: [],
    jars: jars.map((j) => (isObject(j) ? { ...j, need: defaultNeeds.includes(String(j.name)) } : j)),
    history: Array.isArray(data.history)
      ? data.history.map((h) =>
          isObject(h)
            ? {
                ...h,
                goalsAdded: 0,
                jars: Array.isArray(h.jars) ? h.jars.map((j) => (isObject(j) ? { id: idForName(j.name), ...j } : j)) : h.jars,
              }
            : h,
        )
      : data.history,
  };
}

/**
 * Version 2 -> 3 (added food and gas suggestions):
 *  - each jar gets a kind ('food', 'gas' or null), guessed from its name;
 *    only the first food jar and first gas jar get one
 *  - each goal gets startingSaved (money saved before the goal was added): 0
 */
function upgradeV2toV3(data: unknown): unknown {
  if (!isObject(data) || data.schemaVersion !== 2 || !Array.isArray(data.jars)) return data;
  const used = new Set<string>();
  const jars = data.jars.map((j) => {
    if (!isObject(j)) return j;
    const guess = j.removed === true ? null : guessJarKind(String(j.name));
    const kind = guess && !used.has(guess) ? guess : null;
    if (kind) used.add(kind);
    return { ...j, kind };
  });
  const goals = Array.isArray(data.goals)
    ? data.goals.map((g) => (isObject(g) ? { startingSaved: 0, ...g } : g))
    : data.goals;
  return { ...data, schemaVersion: 3, jars, goals };
}

// ---------- shape checks ----------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const isMonth = (v: unknown) => isText(v) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const isDay = (v: unknown) => isText(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isWholeNumber = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v);

function isBudgetState(d: unknown): d is BudgetState {
  if (!isObject(d) || d.schemaVersion !== 3 || !isMonth(d.month) || !isCents(d.savingsGoal)) return false;
  if (![null, 5, 10, 20].includes(d.savingsPercent as number | null)) return false;
  if (!Array.isArray(d.items) || !Array.isArray(d.jars) || !Array.isArray(d.history) || !Array.isArray(d.goals)) return false;
  const itemsOk = d.items.every(
    (i) => isObject(i) && isText(i.id) && isText(i.name) && (i.kind === 'income' || i.kind === 'bill') && isCents(i.amount),
  );
  const jarsOk = d.jars.every(
    (j) =>
      isObject(j) && isText(j.id) && isText(j.name) && isText(j.emoji) && isCents(j.planned) && isCents(j.spent) &&
      typeof j.need === 'boolean' && typeof j.removed === 'boolean' && [null, 'food', 'gas'].includes(j.kind as string | null),
  );
  const goalsOk = d.goals.every(
    (g) =>
      isObject(g) && isText(g.id) && isText(g.name) && isText(g.emoji) && isCents(g.target) && isCents(g.monthly) &&
      isCents(g.startingSaved) &&
      isDay(g.createdDay) && Array.isArray(g.moves) &&
      g.moves.every((m) => isObject(m) && isDay(m.day) && isWholeNumber(m.amount)),
  );
  const last = d.lastSpend;
  const lastOk = last === null || (isObject(last) && isText(last.jarId) && isCents(last.amount));
  const historyOk = d.history.every(
    (h) =>
      isObject(h) && isMonth(h.month) && Array.isArray(h.jars) &&
      h.jars.every((j) => isObject(j) && isText(j.id) && isCents(j.spent)),
  );
  return itemsOk && jarsOk && goalsOk && lastOk && historyOk;
}
