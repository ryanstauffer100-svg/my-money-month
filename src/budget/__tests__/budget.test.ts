import {
  addItem,
  addJar,
  createInitialState,
  jarProgress,
  removeItem,
  removeJar,
  renameJar,
  setJarPlan,
  setSavingsGoal,
  spend,
  summarize,
  undoLastSpend,
  updateItem,
  visibleJars,
} from '../budget';
import type { BudgetState } from '../types';

const DEC_4 = new Date(2026, 11, 4); // 28 days left in December, counting today

/** Simple, predictable ids for tests: id1, id2, ... */
function ids() {
  let n = 0;
  return () => `id${++n}`;
}

/** A typical student month: $1,200 in, $450 of bills, $100 savings goal. */
function sampleMonth(): BudgetState {
  const newId = ids();
  let s = createInitialState(DEC_4, newId); // jars id1..id4: Groceries, Gas, Shopping, Fun
  s = addItem(s, { name: 'Paycheck', kind: 'income', amount: 100000 }, newId);
  s = addItem(s, { name: 'Allowance', kind: 'income', amount: 20000 }, newId);
  s = addItem(s, { name: 'Phone', kind: 'bill', amount: 5000 }, newId);
  s = addItem(s, { name: 'Rent', kind: 'bill', amount: 40000 }, newId);
  s = setSavingsGoal(s, 10000);
  s = setJarPlan(s, 'id1', 25000); // Groceries $250
  s = setJarPlan(s, 'id2', 10000); // Gas $100
  s = setJarPlan(s, 'id3', 15000); // Shopping $150
  s = setJarPlan(s, 'id4', 10000); // Fun $100
  return s;
}

describe('starting out', () => {
  it('has four default jars and nothing else', () => {
    const s = createInitialState(DEC_4, ids());
    expect(s.month).toBe('2026-12');
    expect(s.jars.map((j) => j.name)).toEqual(['Groceries', 'Gas', 'Shopping', 'Fun']);
    expect(summarize(s, DEC_4).started).toBe(false);
  });
});

describe('summarize (the main numbers)', () => {
  it('works out what is left to spend', () => {
    let s = sampleMonth();
    s = spend(s, 'id1', 4999); // $49.99 groceries
    s = spend(s, 'id2', 3000); // $30 gas
    const sum = summarize(s, DEC_4);
    expect(sum.moneyIn).toBe(120000); // $1,200
    expect(sum.bills).toBe(45000); // $450
    expect(sum.spendable).toBe(65000); // 1200 − 450 − 100 savings = $650
    expect(sum.planned).toBe(60000); // jars hold $600
    expect(sum.unplanned).toBe(5000); // $50 still free to put in a jar
    expect(sum.jarsTooBig).toBe(false);
    expect(sum.spent).toBe(7999);
    expect(sum.leftToSpend).toBe(57001); // 650 − 79.99 = $570.01
    expect(sum.daysLeft).toBe(28);
    expect(sum.perDay).toBe(2035); // 570.01 / 28 = 20.3575 -> rounded DOWN to $20.35
    expect(sum.started).toBe(true);
  });

  it('warns when the jars add up to more than you have', () => {
    const s = setJarPlan(sampleMonth(), 'id4', 16000); // Fun $160 -> jars total $660
    const sum = summarize(s, DEC_4);
    expect(sum.unplanned).toBe(-1000); // $10 too much
    expect(sum.jarsTooBig).toBe(true);
  });

  it('shows a negative number and $0 per day when over for the month', () => {
    const s = spend(sampleMonth(), 'id3', 70000); // $700 shopping spree
    const sum = summarize(s, DEC_4);
    expect(sum.leftToSpend).toBe(-5000);
    expect(sum.perDay).toBe(0);
  });

  it('gives the whole amount on the last day of the month', () => {
    const sum = summarize(sampleMonth(), new Date(2026, 11, 31));
    expect(sum.daysLeft).toBe(1);
    expect(sum.perDay).toBe(sum.leftToSpend);
  });
});

describe('jar progress bars', () => {
  const jar = { id: 'j', name: 'Fun', emoji: '🎉', planned: 10000, spent: 0, need: false, kind: null, removed: false };

  it('fills as money is spent', () => {
    expect(jarProgress({ ...jar, spent: 2500 })).toEqual({ left: 7500, isOver: false, fill: 0.25 });
  });

  it('is exactly full, not over, at the limit', () => {
    expect(jarProgress({ ...jar, spent: 10000 })).toEqual({ left: 0, isOver: false, fill: 1 });
  });

  it('turns red (isOver) when over, and the bar stops at full', () => {
    expect(jarProgress({ ...jar, spent: 10001 })).toEqual({ left: -1, isOver: true, fill: 1 });
  });

  it('handles an empty jar', () => {
    expect(jarProgress({ ...jar, planned: 0 }).fill).toBe(0);
    expect(jarProgress({ ...jar, planned: 0, spent: 100 })).toEqual({ left: -100, isOver: true, fill: 1 });
  });
});

describe('Spent and Undo', () => {
  it('adds spending to the right jar', () => {
    const s = spend(spend(sampleMonth(), 'id1', 1000), 'id1', 250);
    expect(s.jars[0].spent).toBe(1250);
    expect(s.jars[1].spent).toBe(0);
  });

  it('ignores $0, negative, fractional or unknown-jar spending', () => {
    const s = sampleMonth();
    expect(spend(s, 'id1', 0)).toBe(s);
    expect(spend(s, 'id1', -5)).toBe(s);
    expect(spend(s, 'id1', 1.5)).toBe(s);
    expect(spend(s, 'nope', 100)).toBe(s);
  });

  it('undoes only the last tap', () => {
    let s = spend(sampleMonth(), 'id1', 1000);
    s = spend(s, 'id2', 500);
    s = undoLastSpend(s);
    expect(s.jars[0].spent).toBe(1000); // first tap stays
    expect(s.jars[1].spent).toBe(0); // last tap undone
    expect(s.lastSpend).toBeNull();
    expect(undoLastSpend(s)).toBe(s); // nothing more to undo
  });

  it('can undo a spend even after the jar was removed', () => {
    let s = spend(sampleMonth(), 'id4', 800);
    s = removeJar(s, 'id4');
    s = undoLastSpend(s);
    expect(summarize(s, DEC_4).spent).toBe(0);
  });
});

describe('managing jars', () => {
  it('adds, renames and removes jars', () => {
    const newId = ids();
    let s = addJar(createInitialState(DEC_4, newId), '  Concerts  ', '🎤', newId);
    expect(s.jars[4]).toMatchObject({ id: 'id5', name: 'Concerts', emoji: '🎤', planned: 0, spent: 0 });
    s = renameJar(s, 'id5', 'Shows', '🎭');
    expect(s.jars[4]).toMatchObject({ name: 'Shows', emoji: '🎭' });
    expect(renameJar(s, 'id5', '   ')).toBe(s); // blank names are ignored
    s = removeJar(s, 'id5');
    expect(s.jars).toHaveLength(4);
  });

  it('keeps the starter jars when you add your own, with an amount', () => {
    const newId = ids();
    let s = addJar(createInitialState(DEC_4, newId), 'Coffee', '☕', () => 'mine');
    s = setJarPlan(s, 'mine', 2500);
    expect(visibleJars(s).map((j) => j.name)).toEqual(['Groceries', 'Gas', 'Shopping', 'Fun', 'Coffee']);
    expect(s.jars[4]).toMatchObject({ planned: 2500, need: false, kind: null });
  });

  it('gives an unnamed new jar a default name and emoji', () => {
    const s = addJar(createInitialState(DEC_4, ids()), '', '');
    expect(s.jars[4]).toMatchObject({ name: 'New jar', emoji: '💖' });
  });

  it('keeps counting money spent from a jar that is removed mid-month', () => {
    let s = spend(sampleMonth(), 'id4', 3000); // $30 fun
    const before = summarize(s, DEC_4).leftToSpend;
    s = removeJar(s, 'id4');
    expect(visibleJars(s).map((j) => j.name)).toEqual(['Groceries', 'Gas', 'Shopping']);
    const after = summarize(s, DEC_4);
    expect(after.leftToSpend).toBe(before); // the $30 is still spent
    expect(after.planned).toBe(50000); // but its plan no longer counts
    expect(spend(s, 'id4', 100)).toBe(s); // and you can't spend from it
  });
});

describe('money in and bills', () => {
  it('rejects blank names and $0 amounts', () => {
    const s = createInitialState(DEC_4, ids());
    expect(addItem(s, { name: ' ', kind: 'income', amount: 100 })).toBe(s);
    expect(addItem(s, { name: 'Job', kind: 'income', amount: 0 })).toBe(s);
  });

  it('edits and removes items', () => {
    let s = sampleMonth();
    const phone = s.items.find((i) => i.name === 'Phone')!;
    s = updateItem(s, phone.id, { amount: 6000 });
    expect(summarize(s, DEC_4).bills).toBe(46000);
    s = removeItem(s, phone.id);
    expect(summarize(s, DEC_4).bills).toBe(40000);
  });
});
