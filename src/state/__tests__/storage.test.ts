import { addItem, createInitialState, spend } from '../../budget/budget';
import { startNewMonthIfNeeded } from '../../budget/newMonth';
import { parseSavedBudget } from '../storage';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

describe('parseSavedBudget', () => {
  it('reads back exactly what was saved, including history', () => {
    let s = createInitialState(new Date(2026, 11, 4));
    s = addItem(s, { name: 'Job', kind: 'income', amount: 50000 });
    s = spend(s, s.jars[0].id, 1234);
    s = startNewMonthIfNeeded(s, new Date(2027, 0, 1)).state;
    s = spend(s, s.jars[1].id, 999);
    expect(parseSavedBudget(JSON.stringify(s))).toEqual(s);
  });

  it.each([
    ['nothing saved', null],
    ['not JSON', '{oops'],
    ['unknown future version', JSON.stringify({ ...createInitialState(new Date()), schemaVersion: 4 })],
    ['decimal money', JSON.stringify({ ...createInitialState(new Date()), savingsGoal: 12.5 })],
    ['bad month', JSON.stringify({ ...createInitialState(new Date()), month: '2026-13' })],
  ])('rejects %s', (_label, raw) => {
    expect(parseSavedBudget(raw)).toBeNull();
  });
});

describe('upgrading data saved by an older version (v1 -> v3)', () => {
  const v1 = {
    schemaVersion: 1,
    month: '2026-12',
    items: [{ id: 'a', name: 'Job', kind: 'income', amount: 50000 }],
    savingsGoal: 2000,
    jars: [
      { id: 'g', name: 'Groceries', emoji: '🥑', planned: 20000, spent: 500, removed: false },
      { id: 'f', name: 'Fun', emoji: '🎉', planned: 5000, spent: 0, removed: false },
    ],
    lastSpend: { jarId: 'g', amount: 500 },
    history: [
      {
        month: '2026-11', moneyIn: 50000, bills: 0, savingsGoal: 0, spent: 700, saved: 49300, extraSaved: 49300,
        goalMet: true, jars: [{ name: 'Fun', emoji: '🎉', planned: 5000, spent: 700 }],
      },
    ],
  };

  it('keeps everything and adds the new fields', () => {
    const s = parseSavedBudget(JSON.stringify(v1))!;
    expect(s).not.toBeNull();
    expect(s.schemaVersion).toBe(3);
    expect(s.items).toEqual(v1.items);
    expect(s.savingsGoal).toBe(2000);
    expect(s.lastSpend).toEqual(v1.lastSpend);
    expect(s.jars.map((j) => [j.name, j.need, j.kind, j.spent])).toEqual([['Groceries', true, 'food', 500], ['Fun', false, null, 0]]);
    expect(s.savingsPercent).toBeNull();
    expect(s.goals).toEqual([]);
  });

  it('links old history to jars by name', () => {
    const s = parseSavedBudget(JSON.stringify(v1))!;
    expect(s.history[0].jars[0]).toMatchObject({ id: 'f', name: 'Fun', spent: 700 });
    expect(s.history[0].goalsAdded).toBe(0);
  });
});

describe('upgrading v2 -> v3', () => {
  it('tags food and gas jars by name, only one of each', () => {
    const v2 = {
      ...JSON.parse(JSON.stringify(createInitialState(new Date(2026, 11, 4)))),
      schemaVersion: 2,
      jars: [
        { id: 'a', name: 'Food 🍕', emoji: '🍕', planned: 0, spent: 0, need: true, removed: false },
        { id: 'b', name: 'Snacks', emoji: '🍪', planned: 0, spent: 0, need: false, removed: false },
        { id: 'c', name: 'Gas', emoji: '⛽', planned: 0, spent: 0, need: true, removed: false },
        { id: 'd', name: 'Fun', emoji: '🎉', planned: 0, spent: 0, need: false, removed: false },
      ],
    };
    const s = parseSavedBudget(JSON.stringify(v2))!;
    expect(s.schemaVersion).toBe(3);
    expect(s.jars.map((j) => j.kind)).toEqual(['food', null, 'gas', null]);
  });
});
