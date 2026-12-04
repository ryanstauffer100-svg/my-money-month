import { addItem, createInitialState, removeJar, setJarPlan, setSavingsGoal, spend, summarize } from '../budget';
import { HISTORY_LIMIT, startNewMonthIfNeeded } from '../newMonth';
import type { BudgetState } from '../types';

const DEC_20 = new Date(2026, 11, 20);
const JAN_2 = new Date(2027, 0, 2);

function ids() {
  let n = 0;
  return () => `id${++n}`;
}

/** December: $1,000 in, $300 bills, $100 goal, spent $450 across jars. */
function december(): BudgetState {
  const newId = ids();
  let s = createInitialState(DEC_20, newId); // jars id1..id4
  s = addItem(s, { name: 'Paycheck', kind: 'income', amount: 100000 }, newId);
  s = addItem(s, { name: 'Phone', kind: 'bill', amount: 30000 }, newId);
  s = setSavingsGoal(s, 10000);
  s = setJarPlan(s, 'id1', 30000);
  s = setJarPlan(s, 'id4', 20000);
  s = spend(s, 'id1', 25000);
  s = spend(s, 'id4', 20000);
  return s;
}

describe('new-month reset', () => {
  it('does nothing in the same month', () => {
    const s = december();
    const result = startNewMonthIfNeeded(s, new Date(2026, 11, 31));
    expect(result.changed).toBe(false);
    expect(result.state).toBe(s);
  });

  it('does nothing if the phone date goes backward', () => {
    const s = december();
    const result = startNewMonthIfNeeded(s, new Date(2026, 10, 15));
    expect(result.changed).toBe(false);
    expect(result.state).toBe(s);
  });

  it('resets spending but keeps income, bills, goal and jar plans', () => {
    const { state, changed } = startNewMonthIfNeeded(december(), JAN_2);
    expect(changed).toBe(true);
    expect(state.month).toBe('2027-01');
    expect(state.jars.map((j) => j.spent)).toEqual([0, 0, 0, 0]);
    expect(state.jars.map((j) => j.planned)).toEqual([30000, 0, 0, 20000]);
    expect(state.items).toEqual(december().items);
    expect(state.savingsGoal).toBe(10000);
    expect(state.lastSpend).toBeNull(); // can't undo last month's spending
    expect(summarize(state, JAN_2).leftToSpend).toBe(60000); // fresh $600
  });

  it('saves the old month to history, counting leftover money as extra saved', () => {
    const { state } = startNewMonthIfNeeded(december(), JAN_2);
    expect(state.history).toHaveLength(1);
    expect(state.history[0]).toEqual({
      month: '2026-12',
      moneyIn: 100000,
      bills: 30000,
      savingsGoal: 10000,
      spent: 45000,
      saved: 25000, // 1000 − 300 − 450 = $250 really left over
      extraSaved: 15000, // $150 more than the $100 goal
      goalMet: true,
      goalsAdded: 0,
      jars: [
        { id: 'id1', name: 'Groceries', emoji: '🥑', planned: 30000, spent: 25000 },
        { id: 'id2', name: 'Gas', emoji: '⛽', planned: 0, spent: 0 },
        { id: 'id3', name: 'Shopping', emoji: '🛍️', planned: 0, spent: 0 },
        { id: 'id4', name: 'Fun', emoji: '🎉', planned: 20000, spent: 20000 },
      ],
    });
  });

  it('records a missed goal when you overspend', () => {
    const s = spend(december(), 'id3', 20000); // $200 more shopping -> left over $50
    const record = startNewMonthIfNeeded(s, JAN_2).state.history[0];
    expect(record.saved).toBe(5000);
    expect(record.extraSaved).toBe(0);
    expect(record.goalMet).toBe(false);
  });

  it('records a negative "saved" when spending is more than money in after bills', () => {
    const s = spend(december(), 'id3', 50000);
    const record = startNewMonthIfNeeded(s, JAN_2).state.history[0];
    expect(record.saved).toBe(-25000);
    expect(record.goalMet).toBe(false);
  });

  it('keeps a removed jar in history, then drops it for the new month', () => {
    const s = removeJar(december(), 'id4'); // Fun had $200 spent
    const { state } = startNewMonthIfNeeded(s, JAN_2);
    expect(state.history[0].spent).toBe(45000);
    expect(state.history[0].jars.map((j) => j.name)).toContain('Fun');
    expect(state.jars.map((j) => j.name)).toEqual(['Groceries', 'Gas', 'Shopping']);
  });

  it('skips history for a month where nothing was set up', () => {
    const empty = createInitialState(DEC_20, ids());
    const { state, changed } = startNewMonthIfNeeded(empty, JAN_2);
    expect(changed).toBe(true);
    expect(state.history).toEqual([]);
  });

  it('handles months away from the app: one record, jumps to the current month', () => {
    const { state } = startNewMonthIfNeeded(december(), new Date(2027, 3, 10)); // April
    expect(state.month).toBe('2027-04');
    expect(state.history.map((h) => h.month)).toEqual(['2026-12']);
  });

  it('keeps newest history first and stops at the limit', () => {
    let s = december();
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) {
      s = spend(s, 'id1', 100);
      s = startNewMonthIfNeeded(s, new Date(2026, 11 + i, 1)).state;
    }
    expect(s.history).toHaveLength(HISTORY_LIMIT);
    expect(s.history[0].month > s.history[1].month).toBe(true);
  });
});
