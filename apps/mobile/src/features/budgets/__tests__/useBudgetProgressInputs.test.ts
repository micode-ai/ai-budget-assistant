/**
 * Budget progress is read through `getState()`, so the screen re-renders only if it subscribes to
 * the expenses and categories behind it (ABA-1072).
 */
import { createElement } from 'react';
import { act, create as render } from 'react-test-renderer';

jest.mock('@/stores/expenseStore', () => {
  const { create } = jest.requireActual('zustand');
  return { useExpenseStore: create(() => ({ expenses: [] })) };
});
jest.mock('@/stores/categoryStore', () => {
  const { create } = jest.requireActual('zustand');
  return { useCategoryStore: create(() => ({ categories: [] })) };
});
jest.mock('@/stores/accountStore', () => ({ useAccountStore: jest.fn() }));
jest.mock('@/stores/hydrateTransactions', () => ({ hydrateTransactions: jest.fn(), useHydrationStore: jest.fn() }));

import { useExpenseStore } from '@/stores/expenseStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useBudgetProgressInputs } from '../useBudgetProgress';

it('re-renders the caller when expenses or categories arrive', () => {
  let renders = 0;
  const Probe = () => {
    useBudgetProgressInputs();
    renders += 1;
    return null;
  };
  act(() => {
    render(createElement(Probe));
  });
  expect(renders).toBe(1);
  act(() => useExpenseStore.setState({ expenses: [{ id: 'e1' }] as never }));
  expect(renders).toBe(2);
  act(() => useCategoryStore.setState({ categories: [{ id: 'c1' }] as never }));
  expect(renders).toBe(3);
});
