// "Saving up for" goals. Built out fully in the Goals step.
import type { MonthKey } from './dates';
import { Cents } from './money';
import type { Goal } from './types';

/** Total saved in a goal: all money added minus all money taken out. */
export function goalSaved(goal: Goal): Cents {
  return goal.moves.reduce((total, m) => total + m.amount, 0);
}

/**
 * Money put into goals during a month, after anything taken out that month.
 * Never below $0: taking out money saved in earlier months doesn't create spending money.
 */
export function goalsAddedIn(goals: Goal[], month: MonthKey): Cents {
  const net = goals
    .flatMap((g) => g.moves)
    .filter((m) => m.day.startsWith(month))
    .reduce((total, m) => total + m.amount, 0);
  return Math.max(0, net);
}
