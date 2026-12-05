import { addItem, createInitialState, renameJar, setJarNeed, setSavingsPercent, spend, summarize } from '../budget';
import { startNewMonthIfNeeded } from '../newMonth';
import { applySuggestion, suggestAmounts } from '../suggest';
import type { BudgetState } from '../types';

// Jars: id1 Groceries (need), id2 Gas (need), id3 Shopping (want), id4 Fun (want)
function ids() {
  let n = 0;
  return () => `id${++n}`;
}

/** $1,000 in, $200 bills -> $800 after bills. */
function start(moneyIn = 100000, bills = 20000): BudgetState {
  const newId = ids();
  let s = createInitialState(new Date(2026, 8, 15), newId); // September 2026
  s = addItem(s, { name: 'Job', kind: 'income', amount: moneyIn }, newId);
  s = addItem(s, { name: 'Phone', kind: 'bill', amount: bills }, newId);
  return setSavingsPercent(s, 10);
}

/** Records months: each entry is [groceries, gas, shopping, fun] spending in cents. */
function withHistory(s: BudgetState, months: number[][]): BudgetState {
  months.forEach((spending, i) => {
    spending.forEach((amount, j) => {
      if (amount > 0) s = spend(s, `id${j + 1}`, amount);
    });
    s = startNewMonthIfNeeded(s, new Date(2026, 9 + i, 1)).state;
  });
  return s;
}

const ok = (s: BudgetState) => {
  const r = suggestAmounts(s);
  if (r.status !== 'ok' && r.status !== 'needs-too-big') throw new Error(`unexpected ${r.status}`);
  return r;
};
const amounts = (s: BudgetState) => ok(s).jars.map((j) => j.amount);

describe('suggested amounts', () => {
  it('asks for income and for how important saving is first', () => {
    expect(suggestAmounts(createInitialState(new Date())).status).toBe('no-income');
    expect(suggestAmounts({ ...start(), savingsPercent: null }).status).toBe('no-percent');
  });

  it('suggests savings as a % of money after bills', () => {
    expect(ok(start()).savingsTarget).toBe(8000); // 10% of $800
    expect(ok(setSavingsPercent(start(), 5)).savingsTarget).toBe(4000);
    expect(ok(setSavingsPercent(start(), 20)).savingsTarget).toBe(16000);
  });

  it('rounds the savings target down to the cent', () => {
    expect(ok(start(100099, 0)).savingsTarget).toBe(10009); // 10% of $1,000.99 = $100.099 -> $100.09
  });

  it('with no history: savings plus food and gas starting guesses, nothing for other jars', () => {
    const r = ok(start());
    expect(r.hasHistory).toBe(false);
    expect(r.savings).toBe(8000);
    // $800 after bills − $80 savings = $720: food 25% = $180, gas 10% = $72
    expect(r.jars.map((j) => [j.jarId, j.amount, j.basis])).toEqual([['id1', 18000, 'guess'], ['id2', 7200, 'guess']]);
  });

  it('uses the average of the last 3 recorded months', () => {
    const s = withHistory(start(), [
      [99999, 0, 0, 0], // oldest: should be ignored (4 months back)
      [30000, 6000, 5000, 9000],
      [20000, 4000, 7000, 3000],
      [25000, 5000, 0, 3001],
    ]);
    const r = ok(s);
    expect(r.jars.map((j) => j.wanted)).toEqual([25000, 5000, 4000, 5000]); // Fun: 15001/3 = 5000.33 -> 5000
    expect(r.jars.map((j) => j.basis)).toEqual(['smart', 'smart', 'history', 'history']); // food & gas use their own rules
    expect(r.jars.every((j) => j.monthsUsed === 3)).toBe(true);
    // Needs 300 + savings 80 + wants 90 = 470 of 800: nothing trimmed.
    expect(amounts(s)).toEqual([25000, 5000, 4000, 5000]);
    expect(r.wantsTrimmed).toBe(false);
    expect(r.free).toBe(80000 - 30000 - 8000 - 9000);
  });

  it('averages only the months a jar existed in', () => {
    const s = withHistory(start(), [[10000, 0, 0, 0]]);
    expect(ok(s).jars[0]).toMatchObject({ wanted: 10000, monthsUsed: 1 });
  });

  it('keeps a jar’s history after it is renamed', () => {
    let s = withHistory(start(), [[0, 0, 0, 6000], [0, 0, 0, 3000]]);
    s = renameJar(s, 'id4', 'Going out', '🪩');
    expect(ok(s).jars[3]).toMatchObject({ jarId: 'id4', wanted: 4500, basis: 'history' });
  });

  it('trims wants first when money is short, keeping needs and savings', () => {
    // After bills $800. Needs $500, savings $80 -> $220 left for wants that want $440.
    const s = withHistory(start(), [[40000, 10000, 24000, 20000]]);
    const r = ok(s);
    expect(r.savings).toBe(8000);
    expect(r.wantsTrimmed).toBe(true);
    expect(r.savingsTrimmed).toBe(false);
    expect(amounts(s)).toEqual([40000, 10000, 12000, 10000]); // each want cut in half
    expect(r.free).toBe(0);
  });

  it('trims savings only after wants are gone', () => {
    // Needs $750 of $800 -> $50 for savings (target $80), $0 for wants.
    const s = withHistory(start(), [[70000, 5000, 3000, 3000]]);
    const r = ok(s);
    expect(r.savings).toBe(5000);
    expect(r.savingsTrimmed).toBe(true);
    expect(amounts(s)).toEqual([70000, 5000, 0, 0]);
  });

  it('never goes over: rounding down leaves a few cents free', () => {
    // $1,000 after bills: needs $900, savings $100 -> $0 for wants, so odd want amounts get trimmed.
    const s = withHistory(start(100000, 0), [[90000, 0, 101, 202]]);
    const r = ok(s);
    const total = r.needsTotal + r.savings + amounts(s)[2] + amounts(s)[3];
    expect(total).toBeLessThanOrEqual(r.afterBills);
    expect(total + r.free).toBe(r.afterBills);
  });

  it('warns when needs alone cost more than you have (even after lowering food and gas)', () => {
    // Shopping is marked a need and averages $900: more than the $800 after bills by itself.
    let s = withHistory(start(), [[20000, 5000, 90000, 5000]]);
    s = setJarNeed(s, 'id3', true);
    const r = ok(s);
    expect(r.status).toBe('needs-too-big');
    expect(amounts(s)).toEqual([0, 0, 90000, 0]); // food and gas lowered to $0 and needs still don't fit
    expect(r.shortBy).toBe(10000);
    expect(r.savings).toBe(0);
  });

  it('lets you choose which jars are needs', () => {
    let s = withHistory(start(), [[40000, 10000, 24000, 20000]]);
    s = setJarNeed(s, 'id3', true); // Shopping is now a need: needs $740 -> savings $60, no wants
    expect(amounts(s)).toEqual([40000, 10000, 24000, 0]);
  });

  it('keeps your own amount, untrimmed, for a jar with no history yet', () => {
    // Wants are short of money, but the new Gym jar keeps its $30 and the others are trimmed.
    let s = withHistory(start(), [[40000, 10000, 24000, 20000]]);
    s = { ...s, jars: [...s.jars, { id: 'new', name: 'Gym', emoji: '🏋️', planned: 3000, spent: 0, need: false, kind: null, removed: false }] };
    const r = ok(s);
    expect(r.jars[4]).toMatchObject({ basis: 'yours', wanted: 3000, amount: 3000, monthsUsed: 0 });
    expect(amounts(s)).toEqual([40000, 10000, 10363, 8636, 3000]); // $190 shared by $440 of wants
    expect(r.savings).toBe(8000);
  });

  it('gives the same suggestion after you use it (no feedback loop)', () => {
    let s = withHistory(start(), [[40000, 10000, 24000, 20000]]);
    s = { ...s, jars: [...s.jars, { id: 'new', name: 'Gym', emoji: '🏋️', planned: 3000, spent: 0, need: false, kind: null, removed: false }] };
    const once = applySuggestion(s, suggestAmounts(s));
    const twice = applySuggestion(once, suggestAmounts(once));
    expect(suggestAmounts(once)).toEqual(suggestAmounts(s));
    expect(twice).toEqual(once);
  });
});

describe('Use these amounts', () => {
  it('copies the suggestion into the savings goal and jars', () => {
    const s = withHistory(start(), [[40000, 10000, 24000, 20000]]);
    const applied = applySuggestion(s, suggestAmounts(s));
    expect(applied.savingsGoal).toBe(8000);
    expect(applied.jars.map((j) => j.planned)).toEqual([40000, 10000, 12000, 10000]);
    expect(summarize(applied, new Date()).jarsTooBig).toBe(false);
  });

  it('with no history, sets savings and the food and gas guesses only', () => {
    const s = start();
    const applied = applySuggestion(s, suggestAmounts(s));
    expect(applied.savingsGoal).toBe(8000);
    expect(applied.jars.map((j) => j.planned)).toEqual([18000, 7200, 0, 0]);
  });

  it('does nothing without income', () => {
    const s = createInitialState(new Date());
    expect(applySuggestion(s, suggestAmounts(s))).toBe(s);
  });
});
