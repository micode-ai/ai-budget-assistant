import { useState, useEffect, useCallback, useRef, forwardRef, useImperativeHandle } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Platform,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { DatePicker } from '@/components/DatePicker';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { useExpenseStore } from '@/stores/expenseStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useProjectStore } from '@/stores/projectStore';
import { getTagsForExpense } from '@/db/tagRepository';
import { getSplitsForExpense, insertSplit, deleteAllSplitsForExpense } from '@/db/splitRepository';
import { api } from '@/services/api';
import { TagChip } from '@/components/TagChip';
import { MerchantInput } from '@/components/MerchantInput';
import { ProjectPicker } from '@/components/ProjectPicker';
import { SplitEditor } from '@/components/SplitEditor';
import {
  TripExpenseSplitPicker,
  validateTripSplit,
} from '@/components/expenses/TripExpenseSplitPicker';
import { RecurringExpenseFields } from '@/components/expenses/RecurringExpenseFields';
import { useRecurringExpenseFields } from '@/hooks/useRecurringExpenseFields';
import { useExpenseChildSelection } from '@/hooks/useExpenseChildSelection';
import { ChildAttributionField } from '@/components/children/ChildAttributionField';
import { useTripExpenseShareFields } from '@/hooks/useTripExpenseShareFields';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { categoryLabel } from '@/utils/entityLabel';
import { formatDate, formatCurrency, generateUUID, SUPPORTED_CURRENCIES, sortCategoriesAsTree } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { GroupTransactionBanner } from '@/components/groups/GroupTransactionBanner';
import { isMirrorOwnedRow, stripMirrorOwnedFields } from '@/features/groups/groupBudgetMirror';
import type { Currency, Expense, ExpenseCategorySplit, MerchantRuleReapplyPreview, Tag } from '@budget/shared-types';
import { fontFamilies } from '@/theme/typography';
import { ContextHint } from '@/components/shared/ContextHint';
import { MerchantActionsHost, type MerchantActionsHandle } from '@/components/merchants/MerchantActionsHost';
import { useExpenseDetailHint } from '@/features/contextHints/useExpenseDetailHint';
import { openMirrorTransferFormFromDetail } from '@/features/contextHints/openMirrorTransferForm';
import { MirrorTransferSheet } from '@/components/contextHints/MirrorTransferSheet';
import type { TransferPrefill } from '@/features/wallet/transferPrefill';

export interface ExpenseDetailsCardHandle {
  triggerSave: () => Promise<void>;
}

interface ExpenseDetailsCardProps {
  expense: Expense;
  isEditing: boolean;
  onSaved: () => void;
  /** Group Trip Wallet (Task 28): true only for `trip`-type accounts. Every
   * prop below is unused/omitted for all other account types, keeping this
   * card a complete no-op there. */
  isTripAccount?: boolean;
  tripMembers?: { userId: string; name: string }[];
  /** Runs before the group banner's link opens a group (the desktop dialog closes itself first). */
  onNavigateAway?: () => void;
  /**
   * H8 recorded this expense as a transfer and deleted it: the host closes the detail (the phone
   * route goes back, the desktop dialog closes). Absent = the host shows its own not-found state.
   */
  onRemoved?: () => void;
  /** The host's `ReceiptSection` loaded an attached receipt image (H13 counts it as a receipt). */
  hasReceipt?: boolean;
}

export const ExpenseDetailsCard = forwardRef<ExpenseDetailsCardHandle, ExpenseDetailsCardProps>(
  function ExpenseDetailsCard(
    { expense, isEditing, onSaved, isTripAccount = false, tripMembers = [], onNavigateAway, onRemoved, hasReceipt = false },
    ref,
  ) {
    const { t } = useTranslation();
    const theme = useTheme();
    const styles = useStyles(createStyles);
    const { updateExpense, setExpenseProject } = useExpenseStore();
    const { getExpenseCategories, getCategoryById } = useCategoryStore();
    const { projects } = useProjectStore();
    // ABA-661: a budget-mirror share row. Its amount, currency and date follow the group (the server
    // ignores edits to them), so they are shown read-only and never sent; the rest is the user's.
    const mirrorOwned = isMirrorOwnedRow(expense);

    // Edit form state
    const [editAmount, setEditAmount] = useState(expense?.amount?.toString() || '');
    // Changing the currency RELABELS the expense — it never converts the amount
    // (same rule as the two-expense merge screen: "the survivor keeps its own
    // currency and amount"). Fixing a wrong currency is the whole point.
    const [editCurrencyCode, setEditCurrencyCode] = useState<Currency>(
      (expense?.currencyCode as Currency) || 'USD',
    );
    const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
    const [editDescription, setEditDescription] = useState(expense?.description || '');
    const [editCategory, setEditCategory] = useState(expense?.categoryId || '');
    const [editProjectId, setEditProjectId] = useState<string | null>(expense?.projectId ?? null);
    const [editMerchant, setEditMerchant] = useState(expense?.merchant || '');
    const [editDate, setEditDate] = useState(expense?.date ? new Date(expense.date) : new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);

    // Start a recurring series from edit mode (ABA-615). Only ever rendered
    // for an expense that is NOT already recurring — the hook's defaults
    // (false/'monthly') are always the right starting point, since there is
    // no existing recurring state on this expense to seed from. An already-
    // recurring expense keeps its "Part of a recurring series" banner +
    // Stop Recurring button (rendered by app/expense/[id].tsx) instead.
    const recurring = useRecurringExpenseFields();

    // Child costs: the "For" row. Editable only in edit mode (which only an
    // editor can enter); view mode and viewers see the chosen children read-only.
    const childSelection = useExpenseChildSelection(expense);

    // Splits and tags
    const [splits, setSplits] = useState<ExpenseCategorySplit[]>([]);
    const [showSplitEditor, setShowSplitEditor] = useState(false);
    const [expenseTags, setExpenseTags] = useState<Tag[]>([]);

    // Trip expense shares (Group Trip Wallet): state + edit-cancel revert live in the hook.
    const trip = useTripExpenseShareFields(expense.id, isTripAccount, isEditing);

    // The detail's one hint (`useExpenseDetailHint`: H7 > H8 > H13 > H9). H7: after a save that recategorised
    // this expense, offer to move the merchant's other expenses too (the rule re-apply sheet,
    // through the host below). H8: this expense mirrors an income in another of the user's
    // accounts — offer to record the pair as a transfer (the confirm sheet below). H13: a shared
    // receipt not split yet — open the split screen. H9: a monthly charge — open the new
    // subscription form prefilled. Phone and
    // desktop dialog both render this card, so both get it.
    const merchantActions = useRef<MerchantActionsHandle>(null);
    const openReapplyPreview = useCallback((preview: MerchantRuleReapplyPreview) => {
      merchantActions.current?.openReapplyPreview(preview);
    }, []);
    const openTransferForm = useCallback(
      (prefill: TransferPrefill) => openMirrorTransferFormFromDetail(prefill, onNavigateAway),
      [onNavigateAway],
    );
    const detailHint = useExpenseDetailHint(expense, {
      openReapplyPreview,
      onRemoved,
      openTransferForm,
      hasReceiptImage: hasReceipt,
      onNavigateAway,
    });
    const consumeMoveTheRest = detailHint.consume;
    useEffect(() => {
      if (isEditing) consumeMoveTheRest();
    }, [isEditing, consumeMoveTheRest]);

    useEffect(() => {
      getTagsForExpense(expense.id).then(setExpenseTags).catch(() => {});
      // Local table first, the expense's own server-supplied splits second.
      // On web `executeSql` resolves to `[]` by design, so without the
      // fallback this card can never show a category breakdown there — which
      // is why the whole feature was invisible in the browser. Local wins when
      // it has rows: an offline edit has not reached the server yet.
      getSplitsForExpense(expense.id)
        .then((local) => setSplits(local.length > 0 ? local : expense.splits ?? []))
        .catch(() => setSplits(expense.splits ?? []));
    }, [expense.id, expense.splits]);

    // Reset edit state whenever editing is turned off
    useEffect(() => {
      if (!isEditing) {
        setEditAmount(expense?.amount?.toString() || '');
        setEditCurrencyCode((expense?.currencyCode as Currency) || 'USD');
        setShowCurrencyPicker(false);
        setEditDescription(expense?.description || '');
        setEditCategory(expense?.categoryId || '');
        setEditProjectId(expense?.projectId ?? null);
        setEditMerchant(expense?.merchant || '');
        setEditDate(expense?.date ? new Date(expense.date) : new Date());
        setShowDatePicker(false);
        recurring.setIsRecurring(false);
        recurring.setRecurringPeriod('monthly');
        childSelection.reset();
      }
    }, [isEditing]);

    const persistSplits = useCallback(async (
      nextSplits: { categoryId: string; amount: number; percentage: number; notes?: string }[]
    ): Promise<void> => {
      await deleteAllSplitsForExpense(expense.id);
      const now = new Date();
      const newSplits: ExpenseCategorySplit[] = [];
      for (const s of nextSplits) {
        const split: ExpenseCategorySplit = {
          id: generateUUID(),
          expenseId: expense.id,
          categoryId: s.categoryId,
          amount: s.amount,
          percentage: s.percentage,
          notes: s.notes,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
          syncVersion: 0,
        };
        await insertSplit(split);
        newSplits.push(split);
      }
      setSplits(newSplits);
      api.setExpenseSplits(expense.id, nextSplits.map(s => ({
        categoryId: s.categoryId,
        amount: s.amount,
        percentage: s.percentage,
        notes: s.notes,
      }))).catch(e => console.error('Failed to sync splits to server:', e));
    }, [expense.id]);

    useImperativeHandle(ref, () => ({
      triggerSave: async () => {
        const numericAmount = parseAmount(editAmount);
        if (!numericAmount || numericAmount <= 0) {
          showAlert(t('common.error'), t('validation.invalidAmount'));
          return;
        }

        if (isTripAccount && !validateTripSplit(trip.splitType, trip.shares, numericAmount)) {
          showAlert(
            t('common.error'),
            trip.splitType === 'exact'
              ? t('trip.splitExactMismatch', { amount: numericAmount.toFixed(2) })
              : t('trip.splitPercentageMismatch'),
          );
          return;
        }

        const oldAmount = expense.amount;

        // Start a new recurring series (ABA-615). Only reachable when the
        // toggle is actually rendered (expense not already recurring — see
        // where `RecurringExpenseFields` is rendered below), so this can
        // never re-roll an existing series' recurringId. Same UUID
        // generator the create form uses for the same field.
        const startingRecurring = !expense.isRecurring && recurring.isRecurring;

        const pushed = updateExpense(expense.id, stripMirrorOwnedFields({
          amount: numericAmount,
          currencyCode: editCurrencyCode,
          description: editDescription.trim(),
          categoryId: editCategory || undefined,
          merchant: editMerchant.trim() === '' ? '' : editMerchant.trim(),
          date: editDate,
          ...(startingRecurring
            ? {
                isRecurring: true,
                recurringId: generateUUID(),
                recurringPeriod: recurring.recurringPeriod,
              }
            : {}),
          ...(isTripAccount ? { splitType: trip.splitType, shares: trip.shares } : {}),
        }, mirrorOwned));

        detailHint.afterSave({
          expense: { id: expense.id, serverId: expense.serverId, clientId: expense.clientId },
          previousCategoryId: expense.categoryId,
          newCategoryId: editCategory,
          merchant: editMerchant,
          pushed,
        });

        if (isTripAccount) {
          trip.markSaved();
        }

        await setExpenseProject(expense.id, editProjectId);
        // Reports its own failure; the rest of the edit is already saved.
        await childSelection.save();

        // Splits are deliberately NOT adjusted here. The server owns their
        // integrity: the same PATCH that carries this amount re-derives a
        // receipt's split from its line-item categories, and proportionally
        // rescales a hand-made one. Doing it here as well raced that write —
        // both paths overwrite the same rows, unordered, so whichever landed
        // last won, and a split the server had correctly decided to remove
        // could be silently reinstated.
        onSaved();
      },
    }));

    const handleSaveSplits = async (
      editorSplits: {
        categoryId: string;
        categoryName: string;
        amount: number;
        percentage: number;
        notes?: string;
      }[]
    ) => {
      if (editorSplits.length < 2) {
        // ABA-885: one category left means the split is gone and the whole
        // expense belongs to that category; none left means just "no split".
        await clearSplits();
        const only = editorSplits[0];
        if (only && only.categoryId !== expense.categoryId) {
          updateExpense(expense.id, { categoryId: only.categoryId });
        }
        setShowSplitEditor(false);
        return;
      }
      await persistSplits(
        editorSplits.map((s) => ({
          categoryId: s.categoryId,
          amount: s.amount,
          percentage: s.percentage,
          notes: s.notes,
        }))
      );
      setShowSplitEditor(false);
    };

    const clearSplits = async () => {
      await deleteAllSplitsForExpense(expense.id);
      setSplits([]);
      api
        .removeExpenseSplits(expense.id)
        .catch((e) => console.warn('Failed to remove splits on server:', e));
    };

    const handleRemoveSplits = async () => {
      showAlert(t('splits.removeSplit'), '', [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: clearSplits,
        },
      ]);
    };

    return (
      <View style={styles.detailsCard}>
        <GroupTransactionBanner row={expense} kind="expense" onNavigate={onNavigateAway} />
        {isEditing && mirrorOwned && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('expenseDetail.amount')}</Text>
            <Text style={styles.detailValue}>
              {formatCurrency(expense.amount, expense.currencyCode)} · {t('groupBudget.followsGroup')}
            </Text>
          </View>
        )}
        {/* Amount — only shown as editable field in edit mode; AmountCard handles view-mode display */}
        {isEditing && !mirrorOwned && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('expenseDetail.amount')}</Text>
            <View style={styles.amountEditRow}>
              <TextInput
                style={[styles.detailEditInput, styles.amountEditInput]}
                value={editAmount}
                onChangeText={setEditAmount}
                keyboardType="decimal-pad"
                autoFocus
              />
              <TouchableOpacity
                style={styles.currencyChip}
                onPress={() => setShowCurrencyPicker((v) => !v)}
                accessibilityLabel={t('expenseDetail.currency')}
              >
                <Text style={styles.currencyChipText}>
                  {SUPPORTED_CURRENCIES.find((c) => c.code === editCurrencyCode)?.symbol || '$'}{' '}
                  {editCurrencyCode}
                </Text>
                <Ionicons
                  name={showCurrencyPicker ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>

            {showCurrencyPicker && (
              <View style={styles.pickerContainer}>
                {SUPPORTED_CURRENCIES.map((currency) => (
                  <TouchableOpacity
                    key={currency.code}
                    style={[
                      styles.pickerItem,
                      editCurrencyCode === currency.code && styles.pickerItemSelected,
                    ]}
                    onPress={() => {
                      setEditCurrencyCode(currency.code as Currency);
                      setShowCurrencyPicker(false);
                    }}
                  >
                    <Text style={styles.pickerSymbol}>{currency.symbol}</Text>
                    <Text style={styles.pickerLabel}>{currency.name}</Text>
                    {editCurrencyCode === currency.code && (
                      <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Trip Expense Split (Group Trip Wallet, trip accounts only) */}
        {isEditing && isTripAccount && tripMembers.length > 0 && (
          <View style={styles.detailRow}>
            <TripExpenseSplitPicker
              members={tripMembers}
              totalAmount={parseAmount(editAmount) || 0}
              initialSplitType={trip.shares.length > 0 ? trip.splitType : undefined}
              initialShares={trip.shares.length > 0 ? trip.shares : undefined}
              onChange={trip.onChange}
            />
          </View>
        )}

        {/* Description */}
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('expenseDetail.description')}</Text>
          {isEditing ? (
            <TextInput
              style={styles.detailEditInput}
              value={editDescription}
              onChangeText={setEditDescription}
            />
          ) : (
            <Text style={styles.detailValue}>
              {expense.description || t('expenseDetail.noDescription')}
            </Text>
          )}
        </View>

        {/* Merchant */}
        {isEditing ? (
          <View style={styles.detailRow}>
            <MerchantInput value={editMerchant} onChangeText={setEditMerchant} />
          </View>
        ) : expense.merchant ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('expenses.merchant')}</Text>
            <Text style={styles.detailValue}>{expense.merchant}</Text>
          </View>
        ) : null}

        {/* Date */}
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('expenseDetail.date')}</Text>
          {isEditing && !mirrorOwned ? (
            <>
              <TouchableOpacity
                style={styles.datePickerButton}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
                <Text style={styles.datePickerText}>
                  {formatDate(editDate, undefined, getIntlLocale())}
                </Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DatePicker
                  value={editDate}
                  onChange={(selectedDate) => {
                    setShowDatePicker(Platform.OS === 'ios');
                    if (selectedDate) setEditDate(selectedDate);
                  }}
                />
              )}
            </>
          ) : (
            <Text style={styles.detailValue}>
              {formatDate(expense.date, undefined, getIntlLocale())}
            </Text>
          )}
        </View>

        {/* Category */}
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>{t('expenseDetail.category')}</Text>
          {isEditing ? (
            <View style={styles.categoryGrid}>
              {sortCategoriesAsTree(getExpenseCategories()).map(({ category: cat, depth }) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    depth === 1 && styles.childCategoryChip,
                    editCategory === cat.id && {
                      backgroundColor: cat.color,
                      borderColor: cat.color,
                    },
                  ]}
                  onPress={() => setEditCategory(editCategory === cat.id ? '' : cat.id)}
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.categoryChipText,
                      editCategory === cat.id && styles.categoryChipTextSelected,
                    ]}
                  >
                    {getCategoryDisplayName(cat, t)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <Text style={styles.detailValue}>
              {(expense.categoryId &&
                (() => {
                  const c = getCategoryById(expense.categoryId);
                  return c ? getCategoryDisplayName(c, t) : null;
                })()) || t('common.uncategorized')}
            </Text>
          )}
        </View>

        {!isEditing && detailHint.view && (
          <View style={styles.detailRow}>
            <ContextHint
              variant="inline"
              text={detailHint.view.text}
              actionLabel={detailHint.view.actionLabel}
              onAction={detailHint.view.onAction}
              onDismiss={detailHint.view.onDismiss}
            />
          </View>
        )}
        <MerchantActionsHost
          ref={merchantActions}
          onReapplied={detailHint.moveTheRestCompleted}
        />
        <MirrorTransferSheet {...detailHint.mirrorSheet} />

        {/* Notes (view-only) */}
        {expense.notes && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('expenseDetail.notes')}</Text>
            <Text style={styles.detailValue}>{expense.notes}</Text>
          </View>
        )}

        {/* Tags (view-only) */}
        {expenseTags.length > 0 && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>{t('tags.title')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {expenseTags.map((tag) => (
                <TagChip key={tag.id} name={tag.name} color={tag.color} size="small" />
              ))}
            </View>
          </View>
        )}

        {/* For (child costs) */}
        <ChildAttributionField
          style={styles.detailRow}
          selection={childSelection}
          disabled={!isEditing}
          displayIds={isEditing ? undefined : (expense.expenseChildren ?? []).map((l) => l.childId)}
        />

        {/* Project */}
        {isEditing ? (
          <View style={styles.detailRow}>
            <ProjectPicker selectedProjectId={editProjectId} onProjectChange={setEditProjectId} />
          </View>
        ) : expense.projectId ? (
          (() => {
            const project = projects.find((p) => p.id === expense.projectId);
            return project ? (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>{t('projects.title')}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: project.color || '#6366F1',
                    }}
                  />
                  <Text style={styles.detailValue}>{project.name}</Text>
                </View>
              </View>
            ) : null;
          })()
        ) : null}

        {/* Start a recurring series (ABA-615). Only offered while editing an
            expense that isn't already part of one — an existing series shows
            its own banner + Stop Recurring button instead (app/expense/[id].tsx),
            and a debt/repayment row can't be recurring, same rule the create
            form applies. */}
        {isEditing && !mirrorOwned && !expense.isRecurring && !expense.isDebt && !expense.isDebtRepayment && (
          <View style={styles.detailRow}>
            <RecurringExpenseFields {...recurring} />
          </View>
        )}

        {/* Category splits display */}
        {splits.length > 0 && !showSplitEditor && (
          <View style={styles.detailRow}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.detailLabel}>{t('splits.title')}</Text>
              {/* Edit reopens SplitEditor seeded with the current splits;
                  persistSplits replaces them, so a receipt's auto-split can
                  be corrected without deleting it first. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <TouchableOpacity
                  onPress={() => setShowSplitEditor(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.edit')}
                  hitSlop={8}
                >
                  <Ionicons name="create-outline" size={16} color={theme.colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleRemoveSplits}
                  accessibilityRole="button"
                  accessibilityLabel={t('splits.removeSplit')}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={16} color={theme.colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
            {splits.map((split) => {
              const cat = getCategoryById(split.categoryId);
              return (
                <View key={split.id} style={styles.splitRow}>
                  <View style={[styles.splitDot, { backgroundColor: cat?.color || '#6B7280' }]} />
                  <Text style={styles.splitName}>
                    {cat ? getCategoryDisplayName(cat, t) : categoryLabel(cat)}
                  </Text>
                  <Text style={styles.splitAmount}>
                    {formatCurrency(split.amount, expense.currencyCode)}
                  </Text>
                  <Text style={styles.splitPercent}>{split.percentage.toFixed(0)}%</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Split editor */}
        {showSplitEditor && (
          <View style={styles.detailRow}>
            <SplitEditor
              totalAmount={expense.amount}
              currencyCode={expense.currencyCode}
              initialSplits={splits.map((s) => {
                const cat = getCategoryById(s.categoryId);
                return {
                  categoryId: s.categoryId,
                  categoryName: cat ? getCategoryDisplayName(cat, t) : categoryLabel(cat),
                  amount: s.amount,
                  percentage: s.percentage,
                  notes: s.notes,
                };
              })}
              onSplitsChange={handleSaveSplits}
              onCancel={() => setShowSplitEditor(false)}
              allowCollapse={splits.length > 0}
            />
          </View>
        )}

        {/* Split by categories button */}
        {!isEditing && !showSplitEditor && splits.length === 0 && (
          <TouchableOpacity style={styles.splitButton} onPress={() => setShowSplitEditor(true)}>
            <Ionicons name="git-branch-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.splitButtonText}>{t('splits.splitExpense')}</Text>
          </TouchableOpacity>
        )}

        {/* Attribution */}
        {expense.createdByUserName && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {t('common.addedBy', { name: expense.createdByUserName })}
            </Text>
          </View>
        )}
        {expense.createdByApp?.name && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {t('common.addedVia', { app: expense.createdByApp.name })}
            </Text>
          </View>
        )}

        {/* Debt info */}
        {expense.isDebt && (
          <View style={styles.debtSection}>
            <View style={styles.debtHeader}>
              <Ionicons name="people-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.debtHeaderText}>{t('debt.lent')}</Text>
            </View>
            {expense.debtContactName && (
              <View style={styles.debtRow}>
                <Text style={styles.debtRowLabel}>{t('debt.contact')}</Text>
                <Text style={styles.debtRowValue}>{expense.debtContactName}</Text>
              </View>
            )}
            {expense.debtDueDate && (
              <View style={styles.debtRow}>
                <Text style={styles.debtRowLabel}>{t('debt.dueDate')}</Text>
                <Text style={styles.debtRowValue}>
                  {new Date(expense.debtDueDate).toLocaleDateString()}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.recordRepaymentButton}
              onPress={() =>
                router.push({
                  pathname: '/income/new',
                  params: {
                    isDebtRepayment: 'true',
                    relatedDebtExpenseId: expense.id,
                    debtContactName: expense.debtContactName || '',
                    currencyCode: expense.currencyCode,
                  },
                })
              }
            >
              <Ionicons name="return-down-back" size={18} color={theme.colors.success} />
              <Text style={styles.recordRepaymentText}>{t('debt.recordRepayment')}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

const createStyles = (theme: Theme) => ({
  detailsCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.md,
  },
  detailRow: {
    paddingVertical: theme.spacing[3.5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  detailLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[1],
  },
  detailValue: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  detailEditInput: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.primary,
    paddingVertical: theme.spacing[1],
  },
  amountEditRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  amountEditInput: {
    flex: 1,
  },
  currencyChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
  },
  currencyChipText: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  pickerContainer: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    marginTop: theme.spacing[2],
    overflow: 'hidden' as const,
  },
  pickerItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[3.5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pickerItemSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  pickerSymbol: {
    fontSize: 18,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
    width: 30,
  },
  pickerLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  datePickerButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[3],
    backgroundColor: theme.colors.divider,
    borderRadius: theme.borderRadius.md,
    alignSelf: 'flex-start' as const,
  },
  datePickerText: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  categoryGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[1],
  },
  childCategoryChip: { marginLeft: theme.spacing[3] },
  categoryChip: {
    width: '31%' as const,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.xl,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryChipText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  categoryChipTextSelected: {
    color: theme.colors.textInverse,
    fontWeight: '600' as const,
  },
  splitRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[2],
    gap: theme.spacing[2],
  },
  splitDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  splitName: {
    flex: 1,
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
  splitAmount: {
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.semiBold,
  },
  splitPercent: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textTertiary,
    width: 36,
    textAlign: 'right' as const,
  },
  splitButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[3],
    marginTop: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderStyle: 'dashed' as const,
  },
  splitButtonText: {
    fontSize: 14,
    color: theme.colors.primary,
    fontFamily: fontFamilies.medium,
  },
  debtSection: {
    marginTop: theme.spacing[4],
    padding: theme.spacing[4],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    gap: theme.spacing[3],
  },
  debtHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  debtHeaderText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.primary,
  },
  debtRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  debtRowLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  debtRowValue: {
    fontSize: 14,
    fontFamily: fontFamilies.medium,
    color: theme.colors.textPrimary,
  },
  recordRepaymentButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.success,
  },
  recordRepaymentText: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.success,
  },
});
