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
  /** Never changes, even when the jar is renamed, so its history stays linked. */
  id: string;
  name: string;
  emoji: string;
  /** How much the user put in this jar for the month. Carries over. */
  planned: Cents;
  /** How much was spent from it this month. Resets each month. */
  spent: Cents;
  /** A need (rent, groceries, gas) is protected first when money is short; a want is trimmed first. */
  need: boolean;
  /** 'food' or 'gas' get the smart suggestion on the jar. Stays when the jar is renamed. */
  kind: JarKind | null;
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

/** One jar in a finished month. */
export interface JarRecord {
  /** The jar's id, so history follows the jar even if it's renamed. */
  id: string;
  name: string;
  emoji: string;
  planned: Cents;
  spent: Cents;
}

/** A finished month, saved for the History screen and for suggestions. */
export interface MonthRecord {
  month: MonthKey;
  moneyIn: Cents;
  bills: Cents;
  savingsGoal: Cents;
  spent: Cents;
  /** Money put into Saving-up-for goals that month (after any taken out). */
  goalsAdded: Cents;
  /** What was really left over: money in − bills − spent. Can be negative. */
  saved: Cents;
  /** Leftover beyond the savings goal (never below 0). */
  extraSaved: Cents;
  goalMet: boolean;
  jars: JarRecord[];
}

/** One time money went into (+) or out of (−) a goal. */
export interface GoalMove {
  /** "2026-12-04": the phone's local date. */
  day: string;
  /** Positive when added, negative when taken out. */
  amount: number;
}

/** Something to save up for over several months (a car, a trip, perfume...). */
export interface Goal {
  id: string;
  name: string;
  emoji: string;
  target: Cents;
  /** Optional: how much you plan to add each month (0 = not set). */
  monthly: Cents;
  /** Money already saved before the goal was made in the app (doesn't count as this month's saving). */
  startingSaved: Cents;
  /** Every add / take out, oldest first. The saved amount and graph come from this. */
  moves: GoalMove[];
  /** The day it was created, so the graph starts there (at startingSaved). */
  createdDay: string;
}

export type SavingsPercent = 5 | 10 | 20;

export type JarKind = 'food' | 'gas';

/** Everything the app saves on the phone. */
export interface BudgetState {
  /** Bumped when the saved format changes, so old data can be upgraded (see storage.ts). */
  schemaVersion: 3;
  /** The month the spending numbers belong to. */
  month: MonthKey;
  items: MoneyItem[];
  savingsGoal: Cents;
  /** "How important is saving?" for suggestions. null until chosen. */
  savingsPercent: SavingsPercent | null;
  jars: Jar[];
  goals: Goal[];
  lastSpend: LastSpend | null;
  /** Past months, newest first. */
  history: MonthRecord[];
}
