import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { LoadGate } from '@/components/shared/LoadGate';
import type { LoadStatus } from '@/features/loading/loadStatus';
import { EmptyState } from '@/components/shared/EmptyState';
import { useTheme, useStyles } from '@/theme';
import { useCategoryStore } from '@/stores/categoryStore';
import { rowId, type LedgerRow } from '@/features/expenses/desktopTable';
import { ledgerGroups } from '@/features/expenses/amountSort';
import { useAuthStore } from '@/stores/authStore';
import { useExchangeRateStore } from '@/stores/exchangeRateStore';
import { resolveNextFocusedRow } from '@/features/expenses/rowKeyboardNav';
import { useDesktopShortcut } from '@/hooks/useDesktopShortcuts';
import { categoryLabel } from '@/utils/entityLabel';
import { TransactionRow } from './transactionTable/TransactionRow';
import { TransactionTableHeader } from './transactionTable/TransactionTableHeader';
import { useTransactionSelection } from './transactionTable/useTransactionSelection';
import { createStyles } from './transactionTable/tableStyles';
import { dominantCurrency, formatDayHeading, formatRowDate } from './transactionTable/rowHelpers';
import type { SortKey, SortDir } from './transactionTable/tableTypes';

interface Props {
  rows: LedgerRow[];
  /** An empty table is a claim, so it is made only when this is `ready`. */
  status: LoadStatus;
  onRetry: () => void;
  selectedRowId: string | null;
  onSelectRow: (row: LedgerRow) => void;
  /** Fallback currency label for a day whose spend rows are (rare, but
   *  possible) mixed-currency — see `dominantCurrency` below. */
  baseCurrency: string;
  /** Gates the entire selection surface (checkbox column, header checkbox,
   *  row context menu / "⋯" button) — a viewer can already read every row via
   *  the detail dialog a plain click opens, and every write this surface
   *  leads to (bulk category/tags/delete, and Duplicate/Delete from the row
   *  menu) is blocked server-side for them anyway, so showing the controls
   *  would just be a dead end. Mirrors the codebase-wide `canEdit`-gating
   *  convention for write affordances (categories/merchants/tags/projects
   *  screens, `ExpenseListItem`'s own checkbox column on mobile, etc). */
  canEdit: boolean;
  /** Only expense ids are ever members of this set — the hook behind it
   *  (`useExpenseMultiSelect`) is typed `Expense[]` and everything behind it
   *  ends at `PATCH /expenses/bulk`; there is no income bulk endpoint. */
  selectedIds: Set<string>;
  /** `useExpenseMultiSelect`'s own `toggleSelection` — a plain click on a
   *  row's checkbox. */
  onToggleRow: (id: string) => void;
  /** `useExpenseMultiSelect`'s own additive `selectIds` — replaces the whole
   *  selection with exactly the given ids. Used for BOTH a shift-click range
   *  (computed here, from the currently rendered order) and the header
   *  checkbox's "select all visible" action (computed here too, from the
   *  same order) — never handed a caller-supplied list, so it can never
   *  select an id this table isn't currently showing. */
  onSelectIds: (ids: string[]) => void;
  /** `useExpenseMultiSelect`'s own `exitMultiSelect` — the header checkbox's
   *  "clear everything" action once every visible selectable row is already
   *  checked. */
  onClearSelection: () => void;
  /** Opens the row's context menu (right-click, or the keyboard-reachable
   *  "⋯" button) at the given viewport coordinates. The menu itself, and the
   *  Edit/Duplicate/Delete handlers behind it, are owned by `ExpensesDesktop`
   *  — this table only ever reports "open a menu for this row, here". */
  onOpenRowMenu: (row: LedgerRow, anchor: { x: number; y: number }) => void;
  /** `false` while `ExpensesDesktop` has a dialog or the row context menu
   *  open. The keyboard row cursor (`↑`/`↓`/`Enter`/`Space`, below) is
   *  disabled in that state — otherwise a background row could visibly move
   *  or get its checkbox toggled while a modal has the user's real
   *  attention, since this table stays mounted underneath an open dialog. */
  keyboardNavEnabled: boolean;
  /** Set when something besides the period narrows the table: an empty one then offers to clear it. */
  onClearFilters?: () => void;
}

/**
 * Day-grouped ledger: expense + income rows sharing one table (design
 * decision 8), grouped by calendar day with an expenses-only subtotal per
 * day. Sortable by date (which day leads) and by amount (one flat list over
 * the whole period, each row carrying its date);
 * Description/Category/Added-by stay plain, non-interactive headers.
 * Header, row, selection and column styles live in `./transactionTable/`.
 */
export function TransactionTable({
  rows,
  status,
  onRetry,
  selectedRowId,
  onSelectRow,
  baseCurrency,
  canEdit,
  selectedIds,
  onToggleRow,
  onSelectIds,
  onClearSelection,
  onOpenRowMenu,
  keyboardNavEnabled,
  onClearFilters,
}: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const categories = useCategoryStore((s) => s.categories);
  const locale = getIntlLocale();

  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // The keyboard row cursor — independent of `selectedRowId` (which row's
  // dialog is open) and `hoveredId` (the mouse). Set by `↑`/`↓` AND by a plain
  // click, so an arrow after closing a row's dialog continues from there.
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  // Whichever of a row's checkbox / "⋯" button has keyboard focus, so both
  // reveal themselves the way a hover does (they are otherwise opacity 0).
  const [focusedControlId, setFocusedControlId] = useState<string | null>(null);

  const categoryById = useMemo(() => {
    const map = new Map<string, { name: string; color?: string }>();
    for (const c of categories) map.set(c.id, { name: categoryLabel(c), color: c.color });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the label follows the UI language
  }, [categories, i18n.language]);

  const rates = useExchangeRateStore((s) => s.rates);
  const userId = useAuthStore((s) => s.user?.id);
  const { flat, groups: dayGroups } = useMemo(
    () => ledgerGroups(rows, sortKey, sortDir, baseCurrency, rates, userId),
    [rows, sortKey, sortDir, baseCurrency, rates, userId],
  );

  const { hasSelection, headerState, handleHeaderToggle, handleCheckboxPress } = useTransactionSelection({
    dayGroups,
    selectedIds,
    onToggleRow,
    onSelectIds,
    onClearSelection,
  });

  // ALL rows (income + expense), in the same rendered order — the keyboard
  // cursor moves through everything on screen, not just the selectable subset.
  const flatRows = useMemo(() => dayGroups.flatMap((g) => g.rows), [dayGroups]);
  const visibleRowOrder = useMemo(() => flatRows.map(rowId), [flatRows]);
  const rowById = useMemo(() => {
    const map = new Map<string, LedgerRow>();
    for (const r of flatRows) map.set(rowId(r), r);
    return map;
  }, [flatRows]);

  // Drop a cursor pointing at a row that is no longer rendered (facet/sort change).
  useEffect(() => {
    if (focusedRowId && !rowById.has(focusedRowId)) setFocusedRowId(null);
  }, [focusedRowId, rowById]);

  useDesktopShortcut(
    'arrowdown',
    () => setFocusedRowId((current) => resolveNextFocusedRow(visibleRowOrder, current, 1)),
    { enabled: keyboardNavEnabled, description: t('shortcuts.navigateRows') }
  );
  useDesktopShortcut(
    'arrowup',
    () => setFocusedRowId((current) => resolveNextFocusedRow(visibleRowOrder, current, -1)),
    { enabled: keyboardNavEnabled, description: t('shortcuts.navigateRows') }
  );
  useDesktopShortcut(
    'enter',
    () => {
      if (!focusedRowId) return;
      const row = rowById.get(focusedRowId);
      if (row) onSelectRow(row);
    },
    { enabled: keyboardNavEnabled, description: t('shortcuts.openRow') }
  );
  // Expense rows only — an income row has no checkbox (everything behind bulk
  // selection ends at `PATCH /expenses/bulk`), so `Space` there is a no-op.
  useDesktopShortcut(
    'space',
    () => {
      if (!focusedRowId) return;
      const row = rowById.get(focusedRowId);
      if (!row || row.kind !== 'expense') return;
      handleCheckboxPress(focusedRowId, { shiftKey: false });
    },
    { enabled: keyboardNavEnabled && canEdit, description: canEdit ? t('shortcuts.toggleRow') : undefined }
  );

  // `TransactionRow` is memoized, so its handlers keep one identity and read the latest props here.
  const latest = useRef({ onSelectRow, onOpenRowMenu, handleCheckboxPress });
  useEffect(() => {
    latest.current = { onSelectRow, onOpenRowMenu, handleCheckboxPress };
  });
  const handleRowPress = useCallback((r: LedgerRow) => {
    // A plain click also moves the keyboard cursor here.
    setFocusedRowId(rowId(r));
    latest.current.onSelectRow(r);
  }, []);
  const pressCheckbox = useCallback<typeof handleCheckboxPress>((...args) => latest.current.handleCheckboxPress(...args), []);
  const openRowMenu = useCallback<typeof onOpenRowMenu>((...args) => latest.current.onOpenRowMenu(...args), []);
  const handleHoverOut = useCallback((id: string) => setHoveredId((current) => (current === id ? null : current)), []);
  const handleControlBlur = useCallback((id: string) => setFocusedControlId((current) => (current === id ? null : current)), []);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  if (rows.length === 0 && status !== 'ready') {
    return <LoadGate failed={status === 'failed'} onRetry={onRetry} rows={8} />;
  }

  if (rows.length === 0 && onClearFilters) {
    return (
      <EmptyState
        icon="search-outline"
        title={t('expenses.nothingFound')}
        body={t('expenses.nothingFoundHint')}
        action={{ label: t('expenses.clearFilters'), onPress: onClearFilters }}
        style={styles.emptyState}
      />
    );
  }

  if (rows.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>{t('expensesDesktop.emptyState')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* A plain View, not a horizontal ScrollView. A horizontal scroller is a
          CSS scroll container on BOTH axes, so `position: sticky` on the header
          row would anchor to it instead of the page scroll and never stick. The
          facet rail collapses below 1440, so the table always has the full 1024
          of a desktop window against its 940 minimum. */}
      <View style={styles.horizontalContent}>
        <View style={styles.table}>
          <TransactionTableHeader
            canEdit={canEdit}
            headerState={headerState}
            onHeaderToggle={handleHeaderToggle}
            sortKey={sortKey}
            sortDir={sortDir}
            onToggleSort={toggleSort}
          />

          {dayGroups.map((group) => {
            const currency = dominantCurrency(group, baseCurrency);
            return (
              <View key={group.day}>
                {!flat && (
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayLabel}>{formatDayHeading(group.day, locale)}</Text>
                    <Text style={[styles.daySubtotal, { fontVariant: ['tabular-nums'] }]}>
                      {group.expenseSubtotal > 0 ? `-${formatCurrency(group.expenseSubtotal, currency)}` : '—'}
                    </Text>
                  </View>
                )}
                {group.rows.map((row) => {
                  const id = rowId(row);
                  const hovered = hoveredId === id;
                  return (
                    <TransactionRow
                      key={id}
                      row={row}
                      dateLabel={flat ? formatRowDate(row, locale) : undefined}
                      categoryById={categoryById}
                      canEdit={canEdit}
                      hovered={hovered}
                      selected={selectedRowId === id}
                      revealed={hovered || focusedControlId === id}
                      checked={row.kind === 'expense' && selectedIds.has(id)}
                      hasSelection={hasSelection}
                      keyboardFocused={keyboardNavEnabled && focusedRowId === id}
                      onPress={handleRowPress}
                      onHoverIn={setHoveredId}
                      onHoverOut={handleHoverOut}
                      onCheckboxPress={pressCheckbox}
                      onControlFocus={setFocusedControlId}
                      onControlBlur={handleControlBlur}
                      onOpenRowMenu={openRowMenu}
                    />
                  );
                })}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
