// Saving and loading the budget on the phone. Nothing is sent anywhere:
// AsyncStorage is a small private storage area that only this app can read.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createInitialState } from '../budget/budget';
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

/** Checks that saved text really is a valid budget. Returns null if not. */
export function parseSavedBudget(raw: string | null): BudgetState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  return isBudgetState(data) ? data : null;
}

// ---------- shape checks ----------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const isMonth = (v: unknown) => isText(v) && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

function isBudgetState(d: unknown): d is BudgetState {
  if (!isObject(d) || d.schemaVersion !== 1 || !isMonth(d.month) || !isCents(d.savingsGoal)) return false;
  if (!Array.isArray(d.items) || !Array.isArray(d.jars) || !Array.isArray(d.history)) return false;
  const itemsOk = d.items.every(
    (i) => isObject(i) && isText(i.id) && isText(i.name) && (i.kind === 'income' || i.kind === 'bill') && isCents(i.amount),
  );
  const jarsOk = d.jars.every(
    (j) =>
      isObject(j) && isText(j.id) && isText(j.name) && isText(j.emoji) && isCents(j.planned) && isCents(j.spent) &&
      typeof j.removed === 'boolean',
  );
  const last = d.lastSpend;
  const lastOk = last === null || (isObject(last) && isText(last.jarId) && isCents(last.amount));
  const historyOk = d.history.every((h) => isObject(h) && isMonth(h.month) && Array.isArray(h.jars));
  return itemsOk && jarsOk && lastOk && historyOk;
}
