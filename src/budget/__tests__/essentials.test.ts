import { addItem, addJar, createInitialState, renameJar, setJarNeed, setSavingsGoal, setSavingsPercent, spend } from '../budget';
import { startNewMonthIfNeeded } from '../newMonth';
import { applyEssential, suggestEssentials } from '../suggest';
import type { BudgetState } from '../types';

// Jars: id1 Groceries (food), id2 Gas (gas), id3 Shopping, id4 Fun. Items: id5 Job, id6 Phone.
function ids() {
  let n = 0;
  return () => `id${++n}`;
}

/** $1,000 in, $200 bills = $800 after bills, 10% savings. */
function start(): BudgetState {
  const newId = ids();
  let s = createInitialState(new Date(2026, 8, 15), newId);
  s = addItem(s, { name: 'Job', kind: 'income', amount: 100000 }, newId);
  s = addItem(s, { name: 'Phone', kind: 'bill', amount: 20000 }, newId);
  return setSavingsPercent(s, 10);
}

/** Records months of [groceries, gas] spending at the current income. */
function withHistory(s: BudgetState, months: [number, number][]): BudgetState {
  months.forEach(([food, gas], i) => {
    if (food) s = spend(s, 'id1', food);
    if (gas) s = spend(s, 'id2', gas);
    s = startNewMonthIfNeeded(s, new Date(2026, 9 + i, 1)).state;
  });
  return s;
}

/** Change the paycheck (item id5) to a new amount. */
const setPay = (s: BudgetState, cents: number): BudgetState => ({
  ...s,
  items: s.items.map((i) => (i.id === 'id5' ? { ...i, amount: cents } : i)),
});

const food = (s: BudgetState) => suggestEssentials(s).find((e) => e.kind === 'food')!;
const gas = (s: BudgetState) => suggestEssentials(s).find((e) => e.kind === 'gas')!;

describe('food and gas: starting guesses (no history)', () => {
  it('food 25% and gas 10% of money after bills and savings', () => {
    // $800 after bills − $80 (10%) savings = $720
    expect(food(start())).toMatchObject({ basis: 'guess', amount: 18000, guessFrom: 72000 });
    expect(gas(start())).toMatchObject({ basis: 'guess', amount: 7200, guessFrom: 72000 });
  });

  it('uses the savings goal amount if no savings % is chosen yet', () => {
    const s = setSavingsGoal({ ...start(), savingsPercent: null }, 20000); // $800 − $200 = $600
    expect(food(s)).toMatchObject({ amount: 15000, savingsUsed: { amount: 20000, percent: null } });
  });

  it('nothing until there is money in', () => {
    expect(suggestEssentials(createInitialState(new Date()))).toEqual([]);
  });
});

describe('food and gas: from history', () => {
  it('starts from the average of up to 3 months when income is the same', () => {
    const s = withHistory(start(), [[40000, 9000], [36000, 11000]]);
    expect(food(s)).toMatchObject({ basis: 'history', average: 38000, monthsUsed: 2, changePercent: 0, adjustPercent: 0, amount: 38000 });
    expect(gas(s).amount).toBe(10000);
  });

  it('moves by HALF of the % change in money after bills', () => {
    // Past months: $800 after bills. Now $880 (+10%) -> food +5%: $400 -> $420.
    const s = setPay(withHistory(start(), [[40000, 10000]]), 108000);
    expect(food(s)).toMatchObject({ average: 40000, pastAfterBills: 80000, changePercent: 10, adjustPercent: 5, amount: 42000, capped: false });
    expect(gas(s).amount).toBe(10500);
  });

  it('goes down too: −20% money after bills -> −10%', () => {
    const s = setPay(withHistory(start(), [[40000, 10000]]), 84000); // $640 after bills
    expect(food(s)).toMatchObject({ changePercent: -20, adjustPercent: -10, amount: 36000 });
  });

  it('never moves more than 25% either way', () => {
    const up = setPay(withHistory(start(), [[40000, 10000]]), 200000); // +125% -> half = 62.5% -> capped at 25%
    expect(food(up)).toMatchObject({ changePercent: 125, adjustPercent: 25, capped: true, amount: 50000 });
    const down = setPay(withHistory(start(), [[40000, 10000]]), 60000); // −50% -> half = −25% exactly
    expect(food(down)).toMatchObject({ adjustPercent: -25, amount: 30000 });
    // −75% -> capped at −25%: food $300, gas $75. But only $200 after bills, so both are then
    // lowered to fit: food $300 × 200/375 = $160.
    const wayDown = setPay(withHistory(start(), [[40000, 10000]]), 40000);
    expect(food(wayDown)).toMatchObject({ adjustPercent: -25, capped: true, amount: 16000, lowered: 14000 });
  });

  it('only uses the last 3 recorded months', () => {
    const s = withHistory(start(), [[99900, 0], [30000, 0], [30000, 0], [30000, 0]]);
    expect(food(s)).toMatchObject({ average: 30000, monthsUsed: 3 });
  });
});

describe('food and gas: lowered so needs fit', () => {
  it('lowers food and gas by the same proportion when all needs cost more than money after bills', () => {
    // Food $600 + gas $300 = $900 of needs, but only $800 after bills -> each × 800/900.
    const s = withHistory(start(), [[60000, 30000]]);
    expect(food(s)).toMatchObject({ amount: 53333, lowered: 6667 });
    expect(gas(s)).toMatchObject({ amount: 26666, lowered: 3334 });
  });

  it('counts other needs first', () => {
    // Shopping is a need (typed $500). Room for food + gas = $800 − $500 = $300 of the $500 they want.
    let s = withHistory(start(), [[40000, 10000]]);
    s = setJarNeed(s, 'id3', true);
    s = { ...s, jars: s.jars.map((j) => (j.id === 'id3' ? { ...j, planned: 50000 } : j)) };
    s = { ...s, history: s.history.map((h) => ({ ...h, jars: h.jars.filter((j) => j.id !== 'id3') })) };
    expect(food(s).amount + gas(s).amount).toBeLessThanOrEqual(30000);
    expect(food(s)).toMatchObject({ amount: 24000, lowered: 16000 });
  });

  it('does not lower a food or gas jar marked as a want', () => {
    let s = withHistory(start(), [[60000, 30000]]);
    s = setJarNeed(s, 'id2', false);
    expect(gas(s)).toMatchObject({ amount: 30000, lowered: 0 });
  });
});

describe('food and gas: jars', () => {
  it('keeps the smart suggestion when the jar is renamed', () => {
    const s = renameJar(withHistory(start(), [[40000, 10000]]), 'id1', 'Food', '🍕');
    expect(food(s)).toMatchObject({ jarId: 'id1', average: 40000 });
  });

  it('"Use this" puts the suggestion in the jar', () => {
    const s = start();
    expect(applyEssential(s, food(s)).jars[0].planned).toBe(18000);
  });

  it('new jars named like food or gas become one only if there is not one already', () => {
    let s = addJar(start(), 'Lunch', '🥪', () => 'lunch');
    expect(s.jars.find((j) => j.id === 'lunch')).toMatchObject({ kind: null }); // Groceries is already food
    s = addJar({ ...s, jars: s.jars.filter((j) => j.id !== 'id2') }, 'Fuel', '⛽', () => 'fuel');
    expect(s.jars.find((j) => j.id === 'fuel')).toMatchObject({ kind: 'gas', need: true });
  });
});
