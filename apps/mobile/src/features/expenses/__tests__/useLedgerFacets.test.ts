/**
 * `useLedgerFacets` — what the desktop transactions screen shows.
 *
 * - Union within a facet group, intersection across groups; income never
 *   matches a chosen merchant.
 * - The expense-only flags drop incomes altogether.
 * - Period and search write BOTH stores, since both streams are on screen.
 */
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';
import type { Expense, Income } from '@budget/shared-types';
import type { SavedView } from '../savedViews';

const mockSetStoreFilters = jest.fn();
let mockStoreFilters: Record<string, unknown> = {};

jest.mock('@/stores/expenseStore', () => ({
  useExpenseStore: Object.assign(
    (sel: (s: unknown) => unknown) => sel({ filters: mockStoreFilters }),
    { getState: () => ({ setFilters: mockSetStoreFilters }) },
  ),
}));

import { useLedgerFacets } from '../useLedgerFacets';

const expense = (id: string, categoryId: string | undefined, merchant: string) =>
  ({ id, categoryId, merchant }) as unknown as Expense;
const income = (id: string, categoryId: string) => ({ id, categoryId }) as unknown as Income;

const inputs = {
  expenses: [expense('e1', 'food', 'Lidl'), expense('e2', 'fuel', 'Orlen'), expense('e3', undefined, 'Lidl')],
  incomes: [income('i1', 'food')],
  searchQuery: '',
  setSearchQuery: jest.fn(),
  expenseFilters: { dateRange: 'month', categoryId: null, merchants: [] as string[], searchQuery: '' },
  setExpenseFilters: jest.fn(),
  incomeFilters: { dateRange: 'month', categoryId: null },
  setIncomeFilters: jest.fn(),
};

type Inputs = Parameters<typeof useLedgerFacets>[0];
type Hook = ReturnType<typeof useLedgerFacets>;

function render(overrides: Record<string, unknown> = {}) {
  const props = { ...inputs, ...overrides } as unknown as Inputs;
  const result = {} as { current: Hook };
  function Probe() {
    result.current = useLedgerFacets(props);
    return null;
  }
  act(() => {
    create(createElement(Probe));
  });
  return result;
}

const ids = (hook: Hook) => hook.visibleRows.map((r) => (r.kind === 'expense' ? r.expense.id : r.income.id));

beforeEach(() => {
  jest.clearAllMocks();
  mockStoreFilters = {};
});

describe('useLedgerFacets', () => {
  it('shows both streams by default and counts the default month as one filter', () => {
    const hook = render();
    expect(ids(hook.current)).toEqual(['e1', 'e2', 'e3', 'i1']);
    expect(hook.current.activeFacetCount).toBe(1);
  });

  it('narrows by kind, keeping the rail rows in step', () => {
    const hook = render();
    act(() => hook.current.setKind('income'));
    expect(ids(hook.current)).toEqual(['i1']);
    expect(hook.current.kindNarrowedRows).toHaveLength(1);
    expect(hook.current.rows).toHaveLength(4);
  });

  it('unions values of one group and intersects the groups', () => {
    const hook = render();
    act(() => hook.current.toggleFacetValue('categoryId', 'food'));
    expect(ids(hook.current)).toEqual(['e1', 'i1']);
    act(() => hook.current.toggleFacetValue('categoryId', 'fuel'));
    expect(ids(hook.current)).toEqual(['e1', 'e2', 'i1']);
    act(() => hook.current.toggleFacetValue('merchant', 'Lidl'));
    expect(ids(hook.current)).toEqual(['e1']);
    expect(hook.current.visibleExpenses.map((e) => e.id)).toEqual(['e1']);
    expect(hook.current.activeFacetCount).toBe(3);
  });

  it('untoggles a value and clears a group', () => {
    const hook = render();
    act(() => hook.current.toggleFacetValue('merchant', 'Lidl'));
    act(() => hook.current.toggleFacetValue('merchant', 'Lidl'));
    expect(hook.current.active.merchant).toEqual([]);
    act(() => hook.current.toggleFacetValue('categoryId', 'fuel'));
    act(() => hook.current.clearFacetGroup('categoryId'));
    expect(ids(hook.current)).toEqual(['e1', 'e2', 'e3', 'i1']);
  });

  it.each(['uncheckedOnly', 'recurringOnly', 'statementRange', 'payment', 'dayRange'])('drops incomes while %s is on', (flag) => {
    mockStoreFilters = { [flag]: true };
    expect(ids(render().current)).toEqual(['e1', 'e2', 'e3']);
  });

  it('clears everything, period and expense-only flags included', () => {
    const hook = render();
    act(() => hook.current.setKind('expenses'));
    act(() => hook.current.toggleFacetValue('categoryId', 'food'));
    act(() => hook.current.clearAllFacets());
    expect(hook.current.kind).toBe('all');
    expect(hook.current.active.categoryId).toEqual([]);
    expect(inputs.setExpenseFilters).toHaveBeenCalledWith({ dateRange: 'all' });
    expect(inputs.setIncomeFilters).toHaveBeenCalledWith({ dateRange: 'all' });
    expect(mockSetStoreFilters).toHaveBeenCalledWith({ uncheckedOnly: false, recurringOnly: false, payment: null });
  });

  it('leaves an empty filtered table with the period kept', () => {
    const hook = render();
    expect(hook.current.narrowed).toBe(false);
    act(() => hook.current.setKind('income'));
    act(() => hook.current.toggleFacetValue('merchant', 'Lidl'));
    expect(hook.current.narrowed).toBe(true);
    act(() => hook.current.clearNarrowing());
    expect(hook.current.narrowed).toBe(false);
    expect(ids(hook.current)).toEqual(['e1', 'e2', 'e3', 'i1']);
    expect(inputs.setSearchQuery).toHaveBeenCalledWith('');
    expect(inputs.setExpenseFilters).not.toHaveBeenCalledWith(expect.objectContaining({ dateRange: expect.anything() }));
  });

  it('writes search and a custom period to both stores', () => {
    const hook = render();
    act(() => hook.current.changeSearch('milk'));
    act(() => hook.current.changeCustomMonth(2, 2026));
    for (const set of [inputs.setExpenseFilters, inputs.setIncomeFilters]) {
      expect(set).toHaveBeenCalledWith({ searchQuery: 'milk' });
      expect(set).toHaveBeenCalledWith({ customMonth: 2, customYear: 2026 });
    }
    expect(inputs.setSearchQuery).toHaveBeenCalledWith('milk');
  });

  it('neutralises lingering phone filters on mount only when there are some', () => {
    render();
    expect(inputs.setExpenseFilters).not.toHaveBeenCalled();
    render({ expenseFilters: { dateRange: 'month', categoryId: 'food', merchants: [], searchQuery: '' } });
    expect(inputs.setExpenseFilters).toHaveBeenCalledWith({ categoryId: null, merchants: [] });
    expect(inputs.setIncomeFilters).toHaveBeenCalledWith({ categoryId: null });
  });

  it('applies a saved view over kind, facets, period and search', () => {
    const hook = render();
    act(() =>
      hook.current.applySavedView({
        kind: 'expenses',
        period: 'year',
        query: 'x',
        categoryIds: ['food'],
        merchants: ['Lidl'],
      } as SavedView),
    );
    expect(ids(hook.current)).toEqual(['e1']);
    expect(inputs.setExpenseFilters).toHaveBeenCalledWith({ dateRange: 'year' });
    expect(inputs.setSearchQuery).toHaveBeenCalledWith('x');
  });
});
