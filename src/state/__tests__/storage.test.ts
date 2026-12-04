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
    ['wrong version', JSON.stringify({ ...createInitialState(new Date()), schemaVersion: 2 })],
    ['decimal money', JSON.stringify({ ...createInitialState(new Date()), savingsGoal: 12.5 })],
    ['bad month', JSON.stringify({ ...createInitialState(new Date()), month: '2026-13' })],
  ])('rejects %s', (_label, raw) => {
    expect(parseSavedBudget(raw)).toBeNull();
  });
});
