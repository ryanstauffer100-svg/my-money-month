import type { MonthKey } from './dates';
import type { Cents } from './money';

/** A paycheck, allowance or other income ("income"), or a bill ("bill"). Carries over every month. */
export interface MoneyItem {
  id: string;
  name: string;
  kind: 'income' | 'bill';
  amount: Cents;
}

/** A money jar (category) like Groceries. */
export interface Jar {
  id: string;
  name: string;
  emoji: string;
  /** How much the user put in this jar for the month. Carries over. */
  planned: Cents;
  /** How much was spent from it this month. Resets each month. */
  spent: Cents;
  /**
   * The user removed this jar, but money was already spent from it this month.
   * It stays hidden in the data so that spending still counts until the month ends.
   */
  removed: boolean;
}

/** The last "Spent" tap, so it can be undone. */
export interface LastSpend {
  jarId: string;
  amount: Cents;
}

/** A finished month, saved for the History screen. */
export interface MonthRecord {
  month: MonthKey;
  moneyIn: Cents;
  bills: Cents;
  savingsGoal: Cents;
  spent: Cents;
  /** What was really left over: money in − bills − spent. Can be negative. */
  saved: Cents;
  /** Leftover beyond the savings goal (never below 0). */
  extraSaved: Cents;
  goalMet: boolean;
  jars: { name: string; emoji: string; planned: Cents; spent: Cents }[];
}

/** Everything the app saves on the phone. */
export interface BudgetState {
  /** Bumped if the saved format ever changes, so old data can be upgraded. */
  schemaVersion: 1;
  /** The month the spending numbers belong to. */
  month: MonthKey;
  items: MoneyItem[];
  savingsGoal: Cents;
  jars: Jar[];
  lastSpend: LastSpend | null;
  /** Past months, newest first. */
  history: MonthRecord[];
}
