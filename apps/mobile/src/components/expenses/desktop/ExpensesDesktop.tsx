import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { useExpensesScreenData, type ActiveTab } from '@/features/expenses/useExpensesScreenData';
import { rowId, type LedgerRow } from '@/features/expenses/desktopTable';
import { trimToVisible } from '@/features/expenses/desktopSelection';
import { getMoveTargets } from '@/features/expenses/moveTargets';
import { canMoveExpenseRow } from '@/features/groups/groupBudgetMirror';
import { useDesktopShortcut } from '@/hooks/useDesktopShortcuts';
import { ExpenseMapView } from '@/components/map/ExpenseMapView';
import { buildExpenseMapPoints } from '@/components/map/buildMapPoints';
import { UncategorizedBanner } from '@/components/categorize/UncategorizedBanner';
import { InboundReceiptsBanner } from '@/components/inboundMail/InboundReceiptsBanner';
import { FACET_RAIL_MIN_WIDTH } from '@/components/webLayout.constants';
import { useTransactionsStatus } from '@/features/loading/useTransactionsStatus';
import { SummaryStrip } from './SummaryStrip';
import { TransactionTable } from './TransactionTable';
import { SavedViewsBar } from '../SavedViewsBar';
import { ResumeDraftRow } from '../ResumeDraftRow';
import { WaitingReceiptsRow } from '@/components/receiptQueue/WaitingReceiptsRow';
import { ClearedBar } from '../ClearedBar';
import { PaymentFilterBar } from '@/components/expenses/PaymentFilterBar';
import { useExpenseStore } from '@/stores/expenseStore';
import { useExchangeRateStore } from '@/stores/exchangeRateStore';
import { summariseSelection } from '@/features/expenses/selectionTotal';
import type { Expense } from '@budget/shared-types';
import { captureView } from '@/features/expenses/savedViews';
import { FacetRail } from './FacetRail';
import { RowContextMenu } from './RowContextMenu';
import { ExpensesDesktopDialogs } from './ExpensesDesktopDialogs';
import { useVehicles } from '@/features/vehicles/useVehicles';
import { usePets } from '@/features/pets/usePets';
import { useIncomeDocumentMarks } from '@/hooks/useIncomeDocumentMarks';
import { useCommentCounts } from '@/features/transactionComments/useTransactionComments';
import { PostSaveHintSlot } from '@/components/shared/PostSaveHintSlot';
import { useLedgerFacets } from '@/features/expenses/useLedgerFacets';
import { useDesktopCreateDialog } from '@/features/expenses/useDesktopCreateDialog';
import { useTransactionsHintSlots } from '@/features/contextHints/useTransactionsHintSlots';
import { DesktopTopBar } from './DesktopTopBar';
import { DesktopBulkBar } from './DesktopBulkBar';
import { FileDropOverlay } from '@/components/shared/FileDropOverlay';
import { useTransactionsFileDrop } from '@/features/fileDrop/useTransactionsFileDrop';

/** The Map toggle only ever applied to the expenses stream (income carries no
 *  location) — mirrors the exact conditional `ExpensesMobile` uses, so a
 *  behaviour that already existed there isn't lost here. */
function isExpensesTab(tab: ActiveTab): boolean {
  return tab === 'expenses';
}

/**
 * Desktop transactions screen (design spec decision 3): a facet rail beside
 * a summary strip and a day-grouped table, all fed by ONE merged expense+
 * income row set (decision 8). The facet rail (task 4) is what narrows that
 * merged set — period and kind (the mobile tab, now a facet) are applied
 * first, then category/merchant (the two `desktopTable.ts` `FacetGroup`
 * members this rail renders — see `FacetRail.tsx`). A row click opens
 * `ExpenseDialog` (task 5); the checkbox column, shift-click, and the row
 * context menu (task 6) drive bulk actions on top of that same row set.
 *
 * This component is layout and wiring. What the screen shows comes from
 * `useLedgerFacets`, the create dialog's state from `useDesktopCreateDialog`,
 * the one-hint-per-screen rule from `useTransactionsHintSlots`; the top bar,
 * bulk bar, rail, table, row menu and dialogs each have their own file in this
 * directory. A new desktop-transactions concern gets its own hook or file, not
 * another inline block here
 * (`docs/tech-debt/expenses-desktop-component-regrowth.md`).
 */
export function ExpensesDesktop() {
  const { t } = useTranslation();
  // Car costs (ABA-805): the bulk action shows only on an account with a vehicle.
  const { vehicles } = useVehicles();
  // Pet costs (ABA-831): likewise only on an account with a pet.
  const { pets } = usePets();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { width } = useWindowDimensions();
  const collapsed = width < FACET_RAIL_MIN_WIDTH;

  const {
    activeTab,
    viewMode,
    setViewMode,
    searchQuery,
    setSearchQuery,
    searchInputRef,
    expenseFilters,
    setExpenseFilters,
    incomeFilters,
    setIncomeFilters,
    expenses,
    incomes,
    baseCurrency,
    canEdit,
    activeChildren,
    multiSelect,
    handleLongPress,
    handleDuplicate,
    handleDeleteFromList,
    categories,
    allTags,
  } = useExpensesScreenData();
  const transactions = useTransactionsStatus();

  // Comment badges in the table (ABA-917): one batched count call per kind.
  useCommentCounts('expense', expenses);
  useCommentCounts('income', incomes);
  useIncomeDocumentMarks(incomes.length);

  // Trip Expense Splitting (Group Trip Wallet): only relevant for `trip`
  // accounts — a complete no-op (no member fetch, no extra props) for every
  // other account type. Mirrors `app/expense/[id].tsx`'s identical block, so
  // the dialog hosting `ExpenseDetailsCard` gets the same trip context that
  // screen already provides it.
  const currentAccount = useAccountStore((s) => s.currentAccount());
  const accountMembersMap = useAccountStore((s) => s.members);
  const loadMembers = useAccountStore((s) => s.loadMembers);
  const isTripAccount = currentAccount?.type === 'trip';
  const tripMembers = isTripAccount && currentAccount
    ? (accountMembersMap[currentAccount.id] || []).map((m) => ({
        userId: m.userId,
        name: m.user?.name || m.user?.email || m.userId,
      }))
    : [];

  useEffect(() => {
    if (isTripAccount && currentAccount) {
      loadMembers(currentAccount.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAccount?.id, isTripAccount]);

  // Move to another account (expense rows only - the API moves expenses, not
  // incomes). Offered only when the caller can edit and some other
  // non-viewer account exists, like the phone's detail screen.
  const accountsForMove = useAccountStore((s) => s.accounts);
  const currentAccountIdForMove = useAccountStore((s) => s.currentAccountId);
  const canMove = canEdit && getMoveTargets(accountsForMove, currentAccountIdForMove).length > 0;
  const [moveExpenseId, setMoveExpenseId] = useState<string | null>(null);

  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  // Fix round 1: whether the dialog about to open for `selectedRowId` should
  // seed straight into edit mode. Set `true` only by the row context menu's
  // Edit action (below); a plain row click always opens read-only, matching
  // the pre-existing behaviour for that path.
  const [dialogInitialEditing, setDialogInitialEditing] = useState(false);
  const { createKind, createInitial, hasDraft, openCreate, openPrefilled, resumeDraft, closeCreate } = useDesktopCreateDialog();
  // Task 10: the categorize review, opened from one of the two uncategorized
  // banners above `SummaryStrip`. Tri-state like `createKind` — `null` means
  // closed, `'expense'`/`'income'` says which banner opened it.
  const [showCategorize, setShowCategorize] = useState<'expense' | 'income' | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const fileDrop = useTransactionsFileDrop(canEdit);
  const [queuedReceiptId, setQueuedReceiptId] = useState<string | null>(null);

  const {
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
  } = useLedgerFacets({
    expenses,
    incomes,
    searchQuery,
    setSearchQuery,
    expenseFilters,
    setExpenseFilters,
    incomeFilters,
    setIncomeFilters,
  });

  // Resolved from the FULL (pre-facet, pre-kind) row set, deliberately — a row
  // the user opened stays open even if a filter narrowed it out of view.
  // `undefined` (row deleted/synced away while open) collapses to `null`, which
  // un-renders the dialog rather than crashing on a stale ref.
  const selectedRow = useMemo(
    () => rows.find((r) => rowId(r) === selectedRowId) ?? null,
    [rows, selectedRowId]
  );
  const closeDialog = () => {
    setSelectedRowId(null);
    setDialogInitialEditing(false);
  };

  const { points: mapPoints, missingCount } = useMemo(() => buildExpenseMapPoints(visibleExpenses), [visibleExpenses]);

  // Task 6 — the SET of currently visible, bulk-selectable ids: expense rows
  // only (constraint 1 — the hook behind `multiSelect` is typed `Expense[]`
  // and everything behind it ends at `PATCH /expenses/bulk`), after every
  // facet (constraint 3). Order doesn't matter here — this feeds only
  // membership checks (the trim effect below), never `rangeBetween`, which
  // needs the table's own RENDERED order and is resolved inside
  // `TransactionTable` from its own day-grouping/sort state.
  const visibleSelectableIds = useMemo(() => visibleExpenses.map((e) => e.id), [visibleExpenses]);
  const fxRates = useExchangeRateStore((s) => s.rates);
  const selectionTotal = useMemo(
    () => summariseSelection(visibleExpenses, multiSelect.selectedIds, baseCurrency, fxRates),
    [visibleExpenses, multiSelect.selectedIds, baseCurrency, fxRates],
  );

  // Judgment call: narrowing a facet UNDER an active selection TRIMS it down
  // to whatever is still visible, rather than leaving it untouched (a bulk
  // action could then silently act on a row the user can no longer see —
  // exactly what constraint 2's "selectIds, never selectAll" rule exists to
  // prevent for the header checkbox) or clearing it outright (which would
  // needlessly discard a selection the very next facet click might restore
  // in full). Deliberately keyed on `visibleSelectableIds` alone, not
  // `multiSelect.selectedIds` — this must react to the FACETS changing, not
  // to every selection change it itself causes, which would self-trigger
  // without ever settling.
  useEffect(() => {
    const trimmed = trimToVisible(multiSelect.selectedIds, visibleSelectableIds);
    if (trimmed !== null) {
      multiSelect.selectIds(trimmed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleSelectableIds]);

  // Row context menu (Step 3) — presentation state (which row, anchored
  // where) owned here. Duplicate/Delete reuse `useExpensesScreenData`'s own
  // `handleDuplicate`/`handleDeleteFromList`, unchanged. Edit does NOT reuse
  // `handleEdit` (fix round 1) — that navigates to `/expense/[id]`, the exact
  // screen decision 4 replaced with this dialog, which would give the row
  // two different "open this" destinations depending on whether the user
  // clicked it or opened its menu. Edit instead opens `ExpenseDialog` itself
  // with `initialEditing` — see the JSX below and `ExpenseDialog`'s own prop
  // doc.
  const [menuState, setMenuState] = useState<{ row: LedgerRow; anchor: { x: number; y: number } } | null>(null);
  const closeMenu = () => setMenuState(null);
  const openMenu = (row: LedgerRow, anchor: { x: number; y: number }) => {
    // Primes `selectedTransaction` inside `useExpensesScreenData()` — the
    // SAME state `handleLongPress` sets for mobile's long-press sheet — so
    // that by the time the user clicks Duplicate or Delete (a later,
    // separate interaction, after this render has committed),
    // `handleDuplicate`/`handleDeleteFromList` read the row THIS menu was
    // opened for. Also flips mobile's own `actionSheetVisible` flag, which is
    // harmless here — this screen never renders `<TransactionActionSheet>`.
    handleLongPress(row.kind === 'expense' ? row.expense : row.income, row.kind);
    setMenuState({ row, anchor });
  };

  // True whenever nothing is already open over the table — the row cursor
  // and its `Enter`/`Space` bindings (registered inside `TransactionTable`)
  // are disabled while this is false, so an open dialog/menu can't have a
  // background row silently move or get toggled underneath it.
  // `showCategorize` too: typing a new category name while focus had left the
  // field (`n`) opened "New Expense" underneath the review and closed it.
  const keyboardNavEnabled = !selectedRow && !createKind && !menuState && !showCategorize && !moveExpenseId && !fileDrop.receipt && !fileDrop.reading && !queuedReceiptId;

  // `/` focuses this screen's search box. `Ctrl`/`Cmd`+`K` used to as well;
  // it is now the shell's command palette on every desktop screen
  // (`WebShell.web.tsx`), so this screen no longer registers it — a second
  // registration here would win (most recent wins) and hide the palette on
  // the one screen people search most.
  useDesktopShortcut('/', () => searchInputRef.current?.focus(), {
    description: t('shortcuts.searchFocus'),
  });

  // `n` opens the same "Add expense" dialog the top bar's button does.
  // No-ops while ANY dialog or menu is already open, rather than stacking a
  // second one — pressing `n` twice in a row must not silently reopen a
  // fresh, empty composer over one the user is mid-way through filling in.
  useDesktopShortcut(
    'n',
    () => {
      if (!keyboardNavEnabled) return;
      openCreate('expense');
    },
    { enabled: canEdit, description: canEdit ? t('shortcuts.newExpense') : undefined }
  );

  const onSelectRow = (row: LedgerRow) => {
    setSelectedRowId(rowId(row));
    // A plain row click always opens read-only — only the context menu's
    // Edit (below) seeds edit mode.
    setDialogInitialEditing(false);
  };

  const showMap = viewMode === 'map' && isExpensesTab(activeTab);

  const {
    onTopHintShown,
    filterVisit,
    onSavedViewsHintShown,
    onSavedViewsHintNode,
    savedViewsHintNode,
    savedViewsHintSuppressed,
    merchantHintSuppressed,
  } = useTransactionsHintSlots(savedViewState);

  const facetRailProps = {
    rows: kindNarrowedRows,
    active,
    onToggleCategory: (categoryId: string) => toggleFacetValue('categoryId', categoryId),
    onToggleMerchant: (merchant: string) => toggleFacetValue('merchant', merchant),
    onClearGroup: clearFacetGroup,
    onClearAll: clearAllFacets,
    activeFacetCount,
    period,
    onPeriodChange: changePeriod,
    customMonth,
    customYear,
    onCustomMonthChange: changeCustomMonth,
    kind,
    onKindChange: setKind,
    onMerchantsMerged: replaceMerged,
    merchantHintSuppressed,
  };

  return (
    <View ref={fileDrop.dropRef} style={styles.root}>
      {(fileDrop.dragOver || fileDrop.reading) && (
        <FileDropOverlay
          busy={fileDrop.reading}
          title={fileDrop.reading ? t('bankImport.analysing') : t('fileDrop.screenTitle')}
          hint={fileDrop.reading ? undefined : t('fileDrop.screenHint')}
        />
      )}
      <DesktopTopBar
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        onSearchChange={changeSearch}
        collapsed={collapsed}
        activeFacetCount={activeFacetCount}
        facetsOpen={dropdownOpen}
        onToggleFacets={() => setDropdownOpen((v) => !v)}
        showViewToggle={isExpensesTab(activeTab)}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        canEdit={canEdit}
        onAddIncome={() => openCreate('income')}
        onAddExpense={() => openCreate('expense')}
        onResumeDraft={hasDraft ? resumeDraft : undefined}
      />

      <PostSaveHintSlot landing="transactions" onShown={onTopHintShown} containerStyle={styles.topHint} />

      {/* One row: three separate strips left most of a wide screen empty (ABA-1099). */}
      <View style={styles.filterRow}>
        <SavedViewsBar
          inline
          state={savedViewState}
          snapshot={captureView(savedViewState)}
          onApply={applySavedView}
          filterVisit={filterVisit}
          hintSuppressed={savedViewsHintSuppressed}
          onHintShown={onSavedViewsHintShown}
          onHintNode={onSavedViewsHintNode}
        />

        {activeTab === 'expenses' && <PaymentFilterBar narrow={narrowExpenses} />}
        {activeTab === 'expenses' && <ClearedBar />}
      </View>

      {collapsed && dropdownOpen && <FacetRail layout="row" {...facetRailProps} />}

      {/* ONE page scroll for the whole screen — filters and rows move together
          and the window's own scrollbar is the only one, instead of a rail
          scroller and a table scroller a few hundred pixels apart. */}
      <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageContent}>
        <View style={styles.body}>
          {!collapsed && <FacetRail layout="stack" {...facetRailProps} />}

        <View style={styles.mainColumn}>
          {savedViewsHintNode && <View style={styles.savedViewsHint}>{savedViewsHintNode}</View>}
          <ResumeDraftRow onResume={resumeDraft} />
          <WaitingReceiptsRow onOpen={setQueuedReceiptId} />
          <InboundReceiptsBanner desktop />
          <UncategorizedBanner onPress={() => setShowCategorize('expense')} />
          <UncategorizedBanner entityType="income" onPress={() => setShowCategorize('income')} />

          <SummaryStrip rows={visibleRows} baseCurrency={baseCurrency} status={transactions.status} />

          {canEdit && multiSelect.selectedIds.size > 0 && (
            <DesktopBulkBar
              multiSelect={multiSelect}
              selectionTotal={selectionTotal}
              baseCurrency={baseCurrency}
              hasVehicles={vehicles.length > 0}
              hasPets={pets.length > 0}
              hasChildren={activeChildren.length > 0}
            />
          )}

          {showMap ? (
            <View style={styles.mapContainer}>
              {missingCount > 0 && (
                <View style={styles.mapBanner}>
                  <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSecondary} />
                  <Text style={styles.mapBannerText}>{t('map.noLocationCount', { count: missingCount })}</Text>
                </View>
              )}
              <ExpenseMapView
                points={mapPoints}
                openLabel={t('map.open')}
                onPointPress={(pointId) => {
                  // The same dialog a row click opens, not a navigate — the
                  // map is a view OF this screen, so leaving it to show one
                  // of its own points would undo decision 4 the moment the
                  // user switched to Map. Falls back to navigating only if
                  // the point somehow isn't among the rows on screen.
                  const row = visibleRows.find((r) => rowId(r) === pointId || (r.kind === 'expense' && r.expense.id === pointId));
                  if (row) {
                    setDialogInitialEditing(false);
                    setSelectedRowId(rowId(row));
                  } else {
                    router.push(`/expense/${pointId}`);
                  }
                }}
                style={styles.map}
              />
            </View>
          ) : (
            <TransactionTable
              rows={visibleRows}
              status={transactions.status}
              onRetry={transactions.retry}
              selectedRowId={selectedRowId}
              onSelectRow={onSelectRow}
              baseCurrency={baseCurrency}
              canEdit={canEdit}
              selectedIds={multiSelect.selectedIds}
              onToggleRow={multiSelect.toggleSelection}
              onSelectIds={multiSelect.selectIds}
              onClearSelection={multiSelect.exitMultiSelect}
              onOpenRowMenu={openMenu}
              keyboardNavEnabled={keyboardNavEnabled}
              onClearFilters={narrowed ? clearNarrowing : undefined}
            />
          )}
          </View>
        </View>
      </ScrollView>

      {menuState && (
        <RowContextMenu
          anchor={menuState.anchor}
          canEdit={canEdit}
          onClose={closeMenu}
          onEdit={() => {
            // Does NOT call `handleEdit` (fix round 1) — that navigates to
            // `/expense/[id]`, the exact screen decision 4 replaced with this
            // dialog. Selects the row and opens the SAME `ExpenseDialog` a
            // plain click would, straight into edit mode, so this row has
            // exactly one "open this" destination regardless of entry point.
            const row = menuState.row;
            closeMenu();
            setSelectedRowId(rowId(row));
            setDialogInitialEditing(true);
          }}
          onDuplicate={() => {
            closeMenu();
            handleDuplicate();
          }}
          cleared={menuState.row.kind === 'expense' ? !!menuState.row.expense.isCleared : undefined}
          onToggleCleared={
            menuState.row.kind === 'expense'
              ? () => {
                  const e = (menuState.row as { expense: Expense }).expense;
                  closeMenu();
                  void useExpenseStore.getState().updateExpense(e.id, { isCleared: !e.isCleared });
                }
              : undefined
          }
          onMove={
            // ABA-661: a group share row or a group-linked payment cannot be moved (400 EXPENSE_LINKED).
            canMove && menuState.row.kind === 'expense' && canMoveExpenseRow(menuState.row.expense)
              ? (() => {
                  const id = menuState.row.expense.id;
                  return () => setMoveExpenseId(id);
                })()
              : undefined
          }
          onDelete={() => {
            closeMenu();
            handleDeleteFromList();
          }}
        />
      )}

      <ExpensesDesktopDialogs
        selectedRow={selectedRow}
        onCloseDialog={closeDialog}
        canEdit={canEdit}
        isTripAccount={isTripAccount}
        tripMembers={tripMembers}
        dialogInitialEditing={dialogInitialEditing}
        onMoveSelected={
          canMove && selectedRow?.kind === 'expense' && canMoveExpenseRow(selectedRow.expense)
            ? () => {
                const id = selectedRow.expense.id;
                closeDialog();
                setMoveExpenseId(id);
              }
            : undefined
        }
        moveExpenseId={moveExpenseId}
        onCloseMove={() => setMoveExpenseId(null)}
        createKind={createKind}
        createInitial={createInitial}
        onCloseCreateDialog={closeCreate}
        droppedReceipt={fileDrop.receipt}
        onCloseReceipt={fileDrop.closeReceipt}
        onEditReceipt={(prefill) => {
          fileDrop.closeReceipt();
          openPrefilled(prefill);
        }}
        queuedReceiptId={queuedReceiptId}
        onCloseQueuedReceipt={() => setQueuedReceiptId(null)}
        onEditQueuedReceipt={(prefill) => {
          setQueuedReceiptId(null);
          openPrefilled(prefill);
        }}
        showCategorize={showCategorize}
        onCloseCategorize={() => setShowCategorize(null)}
        showBulkCategoryPicker={multiSelect.showBulkCategoryPicker}
        onCloseBulkCategoryPicker={() => multiSelect.setShowBulkCategoryPicker(false)}
        categories={categories}
        onBulkSetCategory={multiSelect.handleBulkSetCategory}
        showBulkTagPicker={multiSelect.showBulkTagPicker}
        onCloseBulkTagPicker={() => multiSelect.setShowBulkTagPicker(false)}
        allTags={allTags}
        onBulkAddTags={multiSelect.handleBulkAddTags}
        showBulkChildPicker={multiSelect.showBulkChildPicker}
        onCloseBulkChildPicker={() => multiSelect.setShowBulkChildPicker(false)}
        activeChildren={activeChildren}
        onBulkAssignChildren={(ids) => void multiSelect.handleBulkAssignChildren(ids)}
        showBulkVehiclePicker={multiSelect.showBulkVehiclePicker}
        onCloseBulkVehiclePicker={() => multiSelect.setShowBulkVehiclePicker(false)}
        vehicles={vehicles}
        selectedCount={multiSelect.selectedIds.size}
        onBulkAssignVehicle={(vehicleId, kind) => void multiSelect.handleBulkAssignVehicle(vehicleId, kind)}
        showBulkProjectPicker={multiSelect.showBulkProjectPicker}
        onCloseBulkProjectPicker={() => multiSelect.setShowBulkProjectPicker(false)}
        selectedIds={multiSelect.selectedIds}
        onBulkSetProject={(projectId) => void multiSelect.handleBulkSetProject(projectId)}
        showBulkPetPicker={multiSelect.showBulkPetPicker}
        onCloseBulkPetPicker={() => multiSelect.setShowBulkPetPicker(false)}
        pets={pets}
        onBulkAssignPet={(petId, kind) => void multiSelect.handleBulkAssignPet(petId, kind)}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: {
    flex: 1,
    // Must paint its own ground. Without this the tree is transparent and
    // React Navigation's DefaultTheme background (rgb(242,242,242)) shows
    // through from the navigator above — light grey behind dark-theme text,
    // which made rows unreadable in dark mode. `ExpensesMobile`'s container
    // has always set this; the desktop root simply never did.
    backgroundColor: theme.colors.background,
  },
  topHint: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
  },
  filterRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    columnGap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
  },
  pageScroll: {
    flex: 1,
  },
  pageContent: {
    flexGrow: 1,
  },
  body: {
    flex: 1,
    flexDirection: 'row' as const,
  },
  savedViewsHint: {
    paddingBottom: theme.spacing[2],
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  mapBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
  },
  mapBannerText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
});
