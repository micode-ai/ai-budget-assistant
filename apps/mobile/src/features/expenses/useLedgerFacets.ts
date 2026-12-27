import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Expense } from '@budget/shared-types';
import type { KindFacet, PeriodFacet } from '@/components/expenses/desktop/FacetRail';
import { replaceMergedMerchants } from '@/features/contextHints/merchantHints';
import { useExpenseStore } from '@/stores/expenseStore';
import { CLEARED_EXPENSE_FILTERS, hasFixedDates, narrowsExpenses } from './clearFilters';
import { facetValue, type ActiveFacets, type LedgerRow } from './desktopTable';
import type { SavedView, ScreenFilterState } from './savedViews';
import type { useExpensesScreenData } from './useExpensesScreenData';

type FacetInputs = Pick<
  ReturnType<typeof useExpensesScreenData>,
  | 'expenses'
  | 'incomes'
  | 'searchQuery'
  | 'setSearchQuery'
  | 'expenseFilters'
  | 'setExpenseFilters'
  | 'incomeFilters'
  | 'setIncomeFilters'
>;

type FacetKey = 'categoryId' | 'merchant';

const NO_FACETS: ActiveFacets = { categoryId: [], accountId: [], merchant: [] };

/**
 * Strict intersection, both directions — no kind is exempt from a group.
 * `Income` has its own `categoryId`, so an income row matches a chosen
 * `categoryId` set iff its own categoryId is in it, exactly like an expense
 * row. `merchant` is the one field genuinely absent from `Income`, so an
 * income row never matches a chosen `merchant` set. Reusing `facetValue` (the
 * single place that decides which field a row has for a key) is what keeps
 * this in lockstep with `facetCounts`/`countsForFacet`, which compute the
 * counts shown beside each option.
 */
function matchesDynamicFacet(row: LedgerRow, chosen: string[], key: FacetKey): boolean {
  if (chosen.length === 0) return true;
  if (key === 'merchant' && row.kind !== 'expense') return false;
  const value = facetValue(row, key);
  const bucket = typeof value === 'string' && value.length > 0 ? value : '';
  return chosen.includes(bucket);
}

/**
 * What the desktop transactions screen shows: the merged expense + income row
 * set, narrowed by period, kind, category, merchant and search, plus the
 * handlers the facet rail, the search box and saved views drive it with.
 */
export function useLedgerFacets({
  expenses,
  incomes,
  searchQuery,
  setSearchQuery,
  expenseFilters,
  setExpenseFilters,
  incomeFilters,
  setIncomeFilters,
}: FacetInputs) {
  const [kind, setKind] = useState<KindFacet>('all');
  const [active, setActive] = useState<ActiveFacets>(NO_FACETS);

  // The mobile store's OWN category/merchant filters are single-select
  // (`categoryId: string | null`) or expense-only (`merchants`) — incompatible
  // with this rail's multi-select, both-streams design. Neutralising them once
  // on mount stops a lingering mobile-set filter (e.g. from a live browser
  // resize down to mobile width, picking something there, then back up) from
  // silently narrowing `expenses`/`incomes` a SECOND time underneath this
  // rail's own filtering. `dateRange`/`searchQuery` are left alone — the rail
  // reuses those two as-is.
  useEffect(() => {
    if (expenseFilters.categoryId !== null || expenseFilters.merchants.length > 0 || incomeFilters.categoryId !== null) {
      setExpenseFilters({ categoryId: null, merchants: [] });
      setIncomeFilters({ categoryId: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Both streams, always. `expenses`/`incomes` are already period-filtered (the
  // period facet writes into the same store filters the getters read).
  // "Unchecked only" (ABA-944) and "Recurring only" (ABA-946) are expense-only
  // flags: an income can be neither, so with either on the incomes would
  // otherwise slip through unfiltered.
  const recurringOnlyActive = useExpenseStore((s) => !!s.filters.recurringOnly);
  const expenseOnlyFlag = useExpenseStore(
    (s) =>
      !!s.filters.uncheckedOnly ||
      !!s.filters.recurringOnly ||
      !!s.filters.statementRange ||
      !!s.filters.payment ||
      !!s.filters.dayRange
  );
  const payment = useExpenseStore((s) => s.filters.payment ?? null);
  const dayRange = useExpenseStore((s) => s.filters.dayRange);
  const rows: LedgerRow[] = useMemo(
    () => [
      ...expenses.map((expense) => ({ kind: 'expense' as const, expense })),
      ...(expenseOnlyFlag ? [] : incomes.map((income) => ({ kind: 'income' as const, income }))),
    ],
    [expenses, incomes, expenseOnlyFlag]
  );

  const kindNarrowedRows = useMemo(() => {
    if (kind === 'all') return rows;
    return rows.filter((r) => (kind === 'expenses' ? r.kind === 'expense' : r.kind === 'income'));
  }, [rows, kind]);

  // Union within a group, intersection across groups.
  const visibleRows = useMemo(
    () =>
      kindNarrowedRows.filter(
        (r) =>
          matchesDynamicFacet(r, active.categoryId, 'categoryId') && matchesDynamicFacet(r, active.merchant, 'merchant')
      ),
    [kindNarrowedRows, active]
  );

  // The rail's category and merchant picks, for a count taken outside the visible rows.
  const narrowExpenses = useCallback(
    (list: Expense[]) =>
      list.filter((expense) => {
        const row = { kind: 'expense' as const, expense };
        return (
          matchesDynamicFacet(row, active.categoryId, 'categoryId') &&
          matchesDynamicFacet(row, active.merchant, 'merchant')
        );
      }),
    [active]
  );

  const visibleExpenses = useMemo(
    () => visibleRows.flatMap((r) => (r.kind === 'expense' ? [r.expense] : [])),
    [visibleRows]
  );

  const period = expenseFilters.dateRange;
  const customMonth = expenseFilters.customMonth ?? new Date().getMonth();
  const customYear = expenseFilters.customYear ?? new Date().getFullYear();

  const changePeriod = (next: PeriodFacet) => {
    if (next === 'custom') {
      const now = new Date();
      const update = { dateRange: next, customMonth: now.getMonth(), customYear: now.getFullYear() };
      setExpenseFilters(update);
      setIncomeFilters(update);
    } else {
      setExpenseFilters({ dateRange: next });
      setIncomeFilters({ dateRange: next });
    }
  };

  const changeCustomMonth = (month: number, year: number) => {
    setExpenseFilters({ customMonth: month, customYear: year });
    setIncomeFilters({ customMonth: month, customYear: year });
  };

  const changeSearch = (text: string) => {
    // The mobile handler writes only whichever store matches `activeTab`; here
    // BOTH streams are always on screen, so both filters need the same query.
    setSearchQuery(text);
    setExpenseFilters({ searchQuery: text });
    setIncomeFilters({ searchQuery: text });
  };

  const toggleFacetValue = (group: FacetKey, value: string) => {
    setActive((prev) => {
      const list = prev[group];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...prev, [group]: next };
    });
  };

  const clearFacetGroup = (group: FacetKey) => {
    setActive((prev) => ({ ...prev, [group]: [] }));
  };

  const clearAllFacets = () => {
    setActive(NO_FACETS);
    setKind('all');
    changePeriod('all');
    useExpenseStore.getState().setFilters({ uncheckedOnly: false, recurringOnly: false, payment: null });
  };

  // An empty table is the filters' doing only when something besides the period narrows it.
  const narrowed =
    kind !== 'all' || active.categoryId.length > 0 || active.merchant.length > 0 || narrowsExpenses(expenseFilters);

  /** The way out of an empty filtered table: unlike the rail's "Clear all" it also empties the search and keeps the period. */
  const clearNarrowing = () => {
    if (hasFixedDates(expenseFilters)) changePeriod('month');
    setActive(NO_FACETS);
    setKind('all');
    useExpenseStore.getState().setFilters(CLEARED_EXPENSE_FILTERS);
    changeSearch('');
  };

  const replaceMerged = (sources: string[], target: string) =>
    setActive((a) => ({ ...a, merchant: replaceMergedMerchants(a.merchant, sources, target) }));

  // Saved views: the desktop snapshot is its multi-select facets + kind + period.
  const savedViewState: ScreenFilterState = {
    kind,
    // An Analytics day window is a fixed period, which a view never stores.
    dateRange: dayRange ? 'custom' : period,
    searchQuery,
    categoryIds: active.categoryId,
    merchants: active.merchant,
    payment,
  };

  // Arriving from an Analytics slice: this screen can stay mounted, so its own facets and search
  // would keep narrowing the list under the slice's total.
  useEffect(() => {
    if (!dayRange) return;
    setActive(NO_FACETS);
    setKind('all');
    setSearchQuery('');
  }, [dayRange, setSearchQuery]);

  const applySavedView = (v: SavedView) => {
    useExpenseStore.getState().setFilters({ payment: v.payment });
    setKind(v.kind);
    setActive({ categoryId: v.categoryIds, accountId: [], merchant: v.merchants });
    if (v.period) changePeriod(v.period);
    changeSearch(v.query);
  };

  // How many facet GROUPS currently narrow the view, not how many values are
  // selected. Period defaults to 'month' (the store's own default), so a new
  // desktop session already reads as 1.
  const activeFacetCount =
    (period !== 'all' ? 1 : 0) +
    (kind !== 'all' ? 1 : 0) +
    (active.categoryId.length > 0 ? 1 : 0) +
    (active.merchant.length > 0 ? 1 : 0) +
    (recurringOnlyActive ? 1 : 0) +
    (payment ? 1 : 0);

  return {
    rows,
    kindNarrowedRows,
    visibleRows,
    visibleExpenses,
    narrowExpenses,
    kind,
    setKind,
    active,
    activeFacetCount,
    period,
    customMonth,
    customYear,
    changePeriod,
    changeCustomMonth,
    changeSearch,
    toggleFacetValue,
    clearFacetGroup,
    clearAllFacets,
    narrowed,
    clearNarrowing,
    replaceMerged,
    savedViewState,
    applySavedView,
  };
}
