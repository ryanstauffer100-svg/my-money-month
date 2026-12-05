import { addItem, createInitialState, setSavingsGoal, summarize } from '../budget';
import { daysBetween, dayKey, shortDay } from '../dates';
import {
  addGoal,
  addToGoal,
  editGoal,
  goalProgress,
  goalSeries,
  goalsAddedIn,
  monthsToSave,
  removeGoal,
  takeFromGoal,
  whatIf,
} from '../goals';
import { startNewMonthIfNeeded } from '../newMonth';
import type { BudgetState } from '../types';

const DEC_1 = new Date(2026, 11, 1);
const DEC_5 = new Date(2026, 11, 5);
const DEC_20 = new Date(2026, 11, 20);

function ids() {
  let n = 0;
  return () => `id${++n}`;
}

/** $1,000 in, $200 bills, $80 savings goal, and a $3,000 car goal (id g). */
function start(): BudgetState {
  const newId = ids();
  let s = createInitialState(DEC_1, newId);
  s = addItem(s, { name: 'Job', kind: 'income', amount: 100000 }, newId);
  s = addItem(s, { name: 'Phone', kind: 'bill', amount: 20000 }, newId);
  s = setSavingsGoal(s, 8000);
  return addGoal(s, { name: 'Car', emoji: '🚗', target: 300000, monthly: 25000 }, DEC_1, () => 'g');
}
const car = (s: BudgetState) => s.goals.find((g) => g.id === 'g')!;

describe('dates for goals', () => {
  it('makes day keys and counts days', () => {
    expect(dayKey(DEC_5)).toBe('2026-12-05');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(shortDay('2026-12-05')).toBe('Dec 5');
  });
});

describe('goals', () => {
  it('creates a goal and rejects bad ones', () => {
    const s = start();
    expect(car(s)).toMatchObject({ name: 'Car', emoji: '🚗', target: 300000, monthly: 25000, moves: [], createdDay: '2026-12-01' });
    expect(addGoal(s, { name: ' ', emoji: '', target: 100, monthly: 0 }, DEC_1)).toBe(s);
    expect(addGoal(s, { name: 'Trip', emoji: '', target: 0, monthly: 0 }, DEC_1)).toBe(s);
  });

  it('adds and takes out money, never below $0', () => {
    let s = addToGoal(start(), 'g', 50000, DEC_5);
    s = takeFromGoal(s, 'g', 20000, DEC_20);
    expect(goalProgress(car(s)).saved).toBe(30000);
    s = takeFromGoal(s, 'g', 99999, DEC_20); // only $300 is there
    expect(goalProgress(car(s)).saved).toBe(0);
    expect(takeFromGoal(s, 'g', 100, DEC_20)).toBe(s); // nothing left to take
  });

  it('shows progress, months left (rounded up) and when it is reached', () => {
    let s = addToGoal(start(), 'g', 100000, DEC_5);
    expect(goalProgress(car(s))).toEqual({ saved: 100000, left: 200000, fill: 1 / 3, reached: false, monthsLeft: 8 }); // 2000/250 = 8
    s = editGoal(s, 'g', { monthly: 30000 });
    expect(goalProgress(car(s)).monthsLeft).toBe(7); // 2000/300 = 6.67 -> 7
    s = addToGoal(s, 'g', 250000, DEC_20); // goes past the target
    expect(goalProgress(car(s))).toMatchObject({ reached: true, left: 0, fill: 1, monthsLeft: 0 });
  });

  it('has no months-left without a monthly amount', () => {
    const s = editGoal(start(), 'g', { monthly: 0 });
    expect(goalProgress(car(s)).monthsLeft).toBeNull();
    expect(monthsToSave(100, 0)).toBeNull();
  });

  it('what if: saving more each month gets there sooner', () => {
    const s = addToGoal(start(), 'g', 100000, DEC_5); // $2,000 left at $250/month = 8 months
    expect(whatIf(car(s), 0)).toEqual({ months: 8, sooner: 0 });
    expect(whatIf(car(s), 15000)).toEqual({ months: 5, sooner: 3 }); // $400/month -> 5
    const noPlan = editGoal(s, 'g', { monthly: 0 });
    expect(whatIf(car(noPlan), 10000)).toEqual({ months: 20, sooner: null });
  });

  it('edits and removes goals', () => {
    let s = editGoal(start(), 'g', { name: 'New car', emoji: '🏎️', target: 400000 });
    expect(car(s)).toMatchObject({ name: 'New car', emoji: '🏎️', target: 400000 });
    expect(editGoal(s, 'g', { target: 0 })).toBe(s);
    s = removeGoal(s, 'g');
    expect(s.goals).toEqual([]);
  });

  it('carries goals and their money into the next month', () => {
    const s = addToGoal(start(), 'g', 50000, DEC_5);
    const jan = startNewMonthIfNeeded(s, new Date(2027, 0, 2)).state;
    expect(jan.goals).toEqual(s.goals);
    expect(goalProgress(car(jan)).saved).toBe(50000);
    expect(jan.history[0].goalsAdded).toBe(50000);
  });
});

describe('goals and left to spend', () => {
  const left = (s: BudgetState) => summarize(s, DEC_20).leftToSpend;

  it('money added up to the savings goal does not lower left to spend', () => {
    const before = left(start()); // 1000 − 200 − 80 = $720
    expect(before).toBe(72000);
    expect(left(addToGoal(start(), 'g', 5000, DEC_5))).toBe(72000); // $50 of the $80 savings
    expect(left(addToGoal(start(), 'g', 8000, DEC_5))).toBe(72000); // exactly $80
  });

  it('only the amount above the savings goal lowers left to spend', () => {
    const s = addToGoal(start(), 'g', 10000, DEC_5); // $100 = $80 goal + $20 extra
    const sum = summarize(s, DEC_20);
    expect(sum.goalsAdded).toBe(10000);
    expect(sum.goalsExtra).toBe(2000);
    expect(sum.leftToSpend).toBe(70000);
  });

  it('adds across all goals', () => {
    let s = addGoal(start(), { name: 'Perfume', emoji: '🌸', target: 9000, monthly: 0 }, DEC_1, () => 'p');
    s = addToGoal(addToGoal(s, 'g', 6000, DEC_5), 'p', 6000, DEC_5); // $120 total
    expect(summarize(s, DEC_20).goalsExtra).toBe(4000);
  });

  it('taking money out does not add spending money', () => {
    let s = addToGoal(start(), 'g', 10000, DEC_5); // extra $20
    s = takeFromGoal(s, 'g', 10000, DEC_20); // take it all back out this month
    expect(summarize(s, DEC_20).goalsAdded).toBe(0);
    expect(left(s)).toBe(72000); // back to normal, but never above it

    // Money saved in an earlier month and taken out now doesn't add spending money either.
    const nov = addGoal(createInitialState(new Date(2026, 10, 1)), { name: 'Trip', emoji: '✈️', target: 50000, monthly: 0 }, new Date(2026, 10, 1), () => 't');
    const withMoney = addToGoal(nov, 't', 20000, new Date(2026, 10, 3));
    const dec = startNewMonthIfNeeded(withMoney, DEC_1).state;
    expect(goalsAddedIn(takeFromGoal(dec, 't', 20000, DEC_5).goals, '2026-12')).toBe(0);
  });
});

describe('goal graph points', () => {
  it('starts at $0, steps at each change (one point per day), and ends today', () => {
    let s = addToGoal(start(), 'g', 5000, DEC_5);
    s = addToGoal(s, 'g', 2500, DEC_5); // same day: one point
    s = takeFromGoal(s, 'g', 1000, new Date(2026, 11, 10));
    expect(goalSeries(car(s), DEC_20)).toEqual([
      { day: '2026-12-01', saved: 0 },
      { day: '2026-12-05', saved: 7500 },
      { day: '2026-12-10', saved: 6500 },
      { day: '2026-12-20', saved: 6500 },
    ]);
  });

  it('does not repeat today', () => {
    const s = addToGoal(start(), 'g', 5000, DEC_5);
    expect(goalSeries(car(s), DEC_5).map((p) => p.day)).toEqual(['2026-12-01', '2026-12-05']);
  });
});

describe('amount already saved', () => {
  it('counts toward the goal and starts the graph, but not as this month’s saving', () => {
    const s = addGoal(start(), { name: 'Trip', emoji: '✈️', target: 100000, monthly: 0, alreadySaved: 40000 }, DEC_5, () => 't');
    const trip = s.goals.find((g) => g.id === 't')!;
    expect(goalProgress(trip)).toMatchObject({ saved: 40000, left: 60000 });
    expect(goalSeries(trip, DEC_20)[0]).toEqual({ day: '2026-12-05', saved: 40000 });
    expect(summarize(s, DEC_20).goalsAdded).toBe(0);
    expect(summarize(s, DEC_20).leftToSpend).toBe(72000);
  });

  it('can be taken out like any other saved money', () => {
    let s = addGoal(start(), { name: 'Trip', emoji: '✈️', target: 100000, monthly: 0, alreadySaved: 40000 }, DEC_5, () => 't');
    s = takeFromGoal(s, 't', 50000, DEC_20);
    expect(goalProgress(s.goals.find((g) => g.id === 't')!).saved).toBe(0);
  });
});
