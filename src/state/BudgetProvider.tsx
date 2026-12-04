// Holds the budget while the app is open, shares it with every screen,
// saves every change to the phone, and runs the new-month reset.
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { startNewMonthIfNeeded } from '../budget/newMonth';
import type { BudgetState } from '../budget/types';
import { loadBudget, saveBudget } from './storage';

interface BudgetContextValue {
  state: BudgetState;
  /** Change the budget with one of the functions from src/budget/budget.ts */
  update: (change: (state: BudgetState) => BudgetState) => void;
  /** "Now", refreshed each time the app comes back to the front. */
  today: Date;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [state, setState] = useState<BudgetState | null>(null);
  const [today, setToday] = useState(() => new Date());
  const loaded = useRef(false);

  // 1. Load once when the app starts, then check for a new month.
  useEffect(() => {
    loadBudget(new Date())
      .catch(() => null)
      .then((saved) => {
        if (saved) setState(startNewMonthIfNeeded(saved, new Date()).state);
        loaded.current = true;
        onReady();
      });
  }, [onReady]);

  // 2. Save after every change.
  useEffect(() => {
    if (state && loaded.current) saveBudget(state).catch(() => {});
  }, [state]);

  // 3. When the app comes back to the front, update "today" and check for a new month.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status) => {
      if (status !== 'active') return;
      const now = new Date();
      setToday(now);
      setState((s) => (s ? startNewMonthIfNeeded(s, now).state : s));
    });
    return () => sub.remove();
  }, []);

  const update = useCallback((change: (s: BudgetState) => BudgetState) => {
    setState((s) => (s ? change(s) : s));
  }, []);

  if (!state) return null;
  return <BudgetContext.Provider value={{ state, update, today }}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const value = useContext(BudgetContext);
  if (!value) throw new Error('useBudget must be used inside BudgetProvider');
  return value;
}
