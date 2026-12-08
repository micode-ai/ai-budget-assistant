import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { parseAmountExpression, isAmountExpressionInvalid } from '@/utils/amount';
import { AmountExpressionHelper } from '@/components/AmountExpressionHelper';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useExpenseStore } from '@/stores/expenseStore';
import {
  resolveRecurringPrefill,
  parseRecurringPeriod,
  pickRecurringId,
} from '@/features/expenses/recurringPrefill';
import { queuePostSaveHints, snapshotHintsAnswer } from '@/features/contextHints/queuePostSaveHints';
import { useAuthStore } from '@/stores/authStore';
import { detectUnusualAmount } from '@/features/expenses/unusualAmount';
import { useUnusualAmountSettingsStore } from '@/stores/unusualAmountSettingsStore';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useTagStore } from '@/stores/tagStore';
import { useProjectStore } from '@/stores/projectStore';
import { TagPicker } from '@/components/TagPicker';
import { ProjectPicker } from '@/components/ProjectPicker';
import {
  TripExpenseSplitPicker,
  validateTripSplit,
  type TripExpenseShareValue,
} from '@/components/expenses/TripExpenseSplitPicker';
import { DebtExpenseFields } from '@/components/expenses/DebtExpenseFields';
import { RecurringExpenseFields } from '@/components/expenses/RecurringExpenseFields';
import { CategorySplitSection } from '@/components/expenses/CategorySplitSection';
import { useDebtExpenseFields } from '@/hooks/useDebtExpenseFields';
import { useRecurringExpenseFields } from '@/hooks/useRecurringExpenseFields';
import { useCategorySplitEditor } from '@/hooks/useCategorySplitEditor';
import { useExpenseChildSelection } from '@/hooks/useExpenseChildSelection';
import { ChildAttributionField } from '@/components/children/ChildAttributionField';
import { attributeNewExpense } from '@/features/children/attributeNewExpense';
import { insertSplit } from '@/db/splitRepository';
import { SUPPORTED_CURRENCIES, generateUUID, formatDate, sortCategoriesAsTree } from '@budget/shared-utils';
import type { Currency, ExpenseCategorySplit, ShareType } from '@budget/shared-types';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { CreateCategoryModal } from '@/components/CreateCategoryModal';
import { MerchantInput } from '@/components/MerchantInput';
import { DatePicker } from '@/components/DatePicker';
import { captureCurrentLocation, type CapturedLocation } from '@/services/locationCapture';
import { trackAction } from '@/services/telemetry';
import { useTravelCurrencyStore } from '@/features/travelCurrency/travelCurrencyStore';
import { useTravelCurrencySuggestion, rememberedTravelCurrency } from '@/hooks/useTravelCurrencySuggestion';
import { maybeAskForReview } from '@/features/review/maybeAskForReview';
import { MIN_TRANSACTIONS_AFTER_MANUAL_SAVE } from '@/features/review/shouldAskForReview';
import { useCaptureSuggestionStore } from '@/stores/captureSuggestionStore';
import { hasUsedFasterCapture } from '@/features/captureSuggestion/captureSuggestion';
import { fontFamilies } from '@/theme/typography';

function countryDisplayName(code: string): string {
  try {
    return new Intl.DisplayNames([getIntlLocale()], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

function getContrastTextColor(hexColor: string | undefined): string {
  if (!hexColor || typeof hexColor !== 'string') return '#ffffff';
  const hex = hexColor.replace('#', '');
  if (hex.length < 6) return '#ffffff';
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
}

/**
 * Prefill fields the various "hand off to the create form" flows pass today —
 * `expense/[id].tsx`'s `handleCopy` (duplicate), `useReceiptSave.ts`'s
 * `handleEditExpense` (receipt scan → manual edit), `IncomeDetailsCard.tsx`'s
 * "Record repayment" row, and `AddDebtSheet.tsx`'s "lend money" shortcut.
 * Mirrors the `useLocalSearchParams` shape the route used to declare inline.
 */
export type ExpenseCreatePrefill = {
  amount?: string;
  description?: string;
  merchant?: string;
  categoryId?: string;
  currencyCode?: string;
  isDebt?: string;
  isDebtRepayment?: string;
  relatedDebtIncomeId?: string;
  debtContactName?: string;
  /** ISO date; absent = today. */
  date?: string;
  /** Only `notification` is honoured (share-text-to-capture); anything else saves as manual. */
  source?: string;
  /** Dedup key for a captured text; absent = none. */
  externalRef?: string;
  /** Attach to an existing recurring series (reuse its id, never re-roll it). */
  recurringId?: string;
  recurringPeriod?: string;
};

interface ExpenseCreateFormProps {
  initial?: ExpenseCreatePrefill;
  onDone: () => void;
}

export function ExpenseCreateForm({ initial: rawInitial, onDone }: ExpenseCreateFormProps) {
  // A prefill naming a series is completed from that series' latest expense once.
  const [initial] = useState(() =>
    resolveRecurringPrefill(
      rawInitial,
      useExpenseStore.getState().expenses,
      useCategoryStore.getState().categories,
    ),
  );
  useEffect(() => {
    trackAction('expense_manual', 'started');
  }, []);

  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const { addExpense } = useExpenseStore();
  const { user } = useAuthStore();
  const currentAccount = useAccountStore((s) => s.currentAccount());
  const accountMembersMap = useAccountStore((s) => s.members);
  const loadMembers = useAccountStore((s) => s.loadMembers);
  const { getExpenseCategories, loadCategories, isInitialized: categoriesInitialized } = useCategoryStore();
  const { loadTags } = useTagStore();
  const { loadProjects } = useProjectStore();

  const gpsLocationRef = useRef<CapturedLocation | null>(null);
  const [gpsFix, setGpsFix] = useState<CapturedLocation | null>(null);
  useEffect(() => {
    captureCurrentLocation({ askPermission: true }).then((loc) => {
      gpsLocationRef.current = loc;
      setGpsFix(loc);
    });
  }, []);

  // Trip Expense Splitting (Group Trip Wallet): only relevant for `trip`
  // accounts — a complete no-op (no extra state used, no extra fields sent)
  // for every other account type.
  const isTripAccount = currentAccount?.type === 'trip';
  const tripMembers = isTripAccount && currentAccount
    ? (accountMembersMap[currentAccount.id] || []).map((m) => ({
        userId: m.userId,
        name: m.user?.name || m.user?.email || m.userId,
      }))
    : [];
  const [splitType, setSplitType] = useState<ShareType>('equal');
  const [shares, setShares] = useState<TripExpenseShareValue[]>([]);

  const [amount, setAmount] = useState(initial?.amount || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [merchant, setMerchant] = useState(initial?.merchant || '');
  const [selectedCategory, setSelectedCategory] = useState(initial?.categoryId || '');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  // A remembered travel currency preselects only while the "Using X" chip below says so,
  // so the user can always see and undo it (e.g. after flying home).
  const [rememberedCurrency] = useState<Currency | null>(() =>
    initial?.currencyCode ? null : (rememberedTravelCurrency(currentAccount?.id) as Currency | null),
  );
  const [currencyCode, setCurrencyCode] = useState<Currency>(
    (initial?.currencyCode as Currency) || rememberedCurrency || user?.currencyCode || 'USD',
  );
  const baseCurrencyCode = (user?.currencyCode || 'USD') as Currency;
  const showRememberedChip =
    !!rememberedCurrency && rememberedCurrency !== baseCurrencyCode && currencyCode === rememberedCurrency;
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  // Local-currency nudge: uses the fix captured above, never asks for location itself.
  const travel = useTravelCurrencySuggestion({
    accountId: currentAccount?.id,
    baseCurrency: user?.currencyCode || 'USD',
    currentCurrency: currencyCode,
    location: gpsFix,
  });
  // Defaults to today, so the common case stays a zero-tap field; backdating an
  // expense you forgot to log no longer requires saving it and then editing the
  // date on the detail screen. Not clamped to the past — the edit-mode picker in
  // `ExpenseDetailsCard` accepts any date and the two must agree.
  const [date, setDate] = useState(() => {
    const d = initial?.date ? new Date(initial.date) : null;
    return d && !isNaN(d.getTime()) ? d : new Date();
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCreateCategory, setShowCreateCategory] = useState(false);

  // Recurring, debt, and manual-category-split sub-forms are independently
  // evolving concerns extracted out of this screen's state (tech-debt
  // expense-new-screen-god-file) — each owns its own hook + presentational
  // component; handleSubmit below still reads their values directly.
  const recurring = useRecurringExpenseFields(
    initial?.recurringId
      ? { isRecurring: true, recurringPeriod: parseRecurringPeriod(initial.recurringPeriod) ?? 'monthly' }
      : undefined,
  );

  const isDebtRepayment = initial?.isDebtRepayment === 'true';
  const debt = useDebtExpenseFields({
    isDebt: initial?.isDebt === 'true',
    debtContactName: initial?.debtContactName,
  });

  const categorySplit = useCategorySplitEditor();

  // Child costs: the "For" row. A new expense has no receipt lines, so there is
  // nothing to replace — the children are attributed right after the save.
  const childSelection = useExpenseChildSelection();

  useEffect(() => {
    if (!categoriesInitialized) loadCategories();
    loadTags();
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isTripAccount && currentAccount) {
      loadMembers(currentAccount.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAccount?.id, isTripAccount]);

  const handleSubmit = async (opts?: { amountOverride?: number; skipUnusualCheck?: boolean }) => {
    const numericAmount = opts?.amountOverride ?? parseAmountExpression(amount);
    if (!numericAmount || numericAmount <= 0) {
      trackAction('expense_manual', 'failed');
      showAlert(t('common.error'), t('validation.invalidAmount'));
      return;
    }

    if (!description.trim()) {
      trackAction('expense_manual', 'failed');
      showAlert(t('common.error'), t('validation.noDescription'));
      return;
    }

    if (isTripAccount && !validateTripSplit(splitType, shares, numericAmount)) {
      trackAction('expense_manual', 'failed');
      showAlert(
        t('common.error'),
        splitType === 'exact'
          ? t('trip.splitExactMismatch', { amount: numericAmount.toFixed(2) })
          : t('trip.splitPercentageMismatch'),
      );
      return;
    }

    // Typo check: one non-blocking prompt per save, purely from rows already on the device.
    // Skipped for an exact trip split: its shares are absolute amounts summing to the typed
    // total, so accepting a suggested amount would make the split invalid.
    const exactTripSplit = isTripAccount && splitType === 'exact';
    if (!exactTripSplit && !opts?.skipUnusualCheck && useUnusualAmountSettingsStore.getState().enabled) {
      const unusual = detectUnusualAmount({
        amount: numericAmount,
        categoryId: selectedCategory,
        currencyCode,
        isDebt: debt.isDebt || isDebtRepayment,
        isSplit: categorySplit.pendingSplits.length >= 2,
        history: useExpenseStore.getState().expenses,
      });
      if (unusual) {
        const suggested = unusual.suggestion.toFixed(2);
        showAlert(
          t('unusualAmount.title', { amount: suggested }),
          t('unusualAmount.message', { amount: numericAmount.toFixed(2), median: unusual.median.toFixed(2) }),
          [
            {
              text: t('unusualAmount.use', { amount: suggested }),
              onPress: () => {
                setAmount(suggested);
                void handleSubmit({ amountOverride: unusual.suggestion, skipUnusualCheck: true });
              },
            },
            {
              text: t('unusualAmount.keep'),
              style: 'cancel',
              onPress: () => void handleSubmit({ skipUnusualCheck: true }),
            },
          ],
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const { pendingSplits } = categorySplit;
      const splitsPayload = pendingSplits.length >= 2
        ? pendingSplits.map(s => ({
            categoryId: s.categoryId,
            amount: s.amount,
            percentage: s.percentage,
            notes: s.notes,
          }))
        : undefined;

      // The hints answer as it stands BEFORE this write (H3/H5 must never decide from a later one).
      const hintsBefore = snapshotHintsAnswer();
      const newExpense = await addExpense({
        userId: user?.id || '',
        amount: numericAmount,
        currencyCode,
        description: description.trim(),
        merchant: merchant.trim() || undefined,
        categoryId: selectedCategory || undefined,
        tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
        projectId: selectedProjectId || undefined,
        date,
        source: initial?.source === 'notification' ? 'notification' : 'manual',
        externalRef: initial?.source === 'notification' ? initial.externalRef || undefined : undefined,
        isRecurring: recurring.isRecurring,
        recurringId: pickRecurringId(initial?.recurringId, recurring.isRecurring, generateUUID),
        recurringPeriod: recurring.isRecurring ? recurring.recurringPeriod : undefined,
        isDebt: debt.isDebt && !isDebtRepayment,
        isDebtRepayment,
        debtContactName: (debt.isDebt || isDebtRepayment) ? debt.debtContactName.trim() || undefined : undefined,
        debtDueDate: debt.isDebt && debt.debtDueDate ? debt.debtDueDate : undefined,
        relatedDebtIncomeId: isDebtRepayment ? initial?.relatedDebtIncomeId : undefined,
        splits: splitsPayload,
        ...(isTripAccount ? { splitType, shares } : {}),
        location: gpsLocationRef.current ?? undefined,
      });
      // Context hints H3/H5: decided now from what the device holds; never awaited, never throws.
      queuePostSaveHints({ kind: 'expense', accountId: newExpense.accountId, id: newExpense.id, merchant: newExpense.merchant, categoryId: newExpense.categoryId }, hintsBefore);

      // Save category splits locally
      if (pendingSplits.length >= 2) {
        const now = new Date();
        for (const s of pendingSplits) {
          const split: ExpenseCategorySplit = {
            id: generateUUID(),
            expenseId: newExpense.id,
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
        }
      }

      if (childSelection.selected.length > 0) {
        const childIds = childSelection.selected;
        // Not awaited: on web it waits for the expense's own create to land.
        attributeNewExpense(newExpense.id, childIds).catch((e) => {
          console.warn('[children] new expense not attributed:', e instanceof Error ? e.message : String(e));
          showAlert(t('common.error'), t('children.assignFailed'));
        });
      }

      trackAction('expense_manual', 'completed');
      // ABA-682: counts toward the one-time "faster ways" suggestion, which is
      // mounted at the root and appears over whatever screen onDone returns to.
      useCaptureSuggestionStore
        .getState()
        .recordManualSave(hasUsedFasterCapture(useExpenseStore.getState().expenses));
      onDone();
      // ABA-733: the everyday success moment, so the rating ask can actually be
      // reached — it used to ride only on a receipt-scan Done, which few users
      // ever hit. Skipped when the faster-capture suggestion is about to appear
      // over the same screen: two sheets on one save is how a prompt earns a
      // one-star answer. Throttles itself; a no-op on web.
      if (!useCaptureSuggestionStore.getState().isPending) {
        void maybeAskForReview({ minTransactions: MIN_TRANSACTIONS_AFTER_MANUAL_SAVE });
      }
    } catch {
      trackAction('expense_manual', 'failed');
      showAlert(t('common.error'), t('errors.saveFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.flex}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
          {/* Amount */}
          <View style={styles.amountContainer}>
            <TouchableOpacity
              style={styles.currencyButton}
              onPress={() => setShowCurrencyPicker(!showCurrencyPicker)}
            >
              <Text style={styles.currencyText}>
                {SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode)?.symbol || '$'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              placeholder={t('expenseNew.amountPlaceholder')}
              placeholderTextColor={theme.colors.textDisabled}
              keyboardType="decimal-pad"
              autoFocus={!initial?.amount}
            />
          </View>
          <AmountExpressionHelper value={amount} onChange={setAmount} />

          {showRememberedChip && (
            <TouchableOpacity
              style={styles.travelChip}
              onPress={() => {
                setCurrencyCode(baseCurrencyCode);
                if (currentAccount?.id) useTravelCurrencyStore.getState().forget(currentAccount.id);
              }}
              accessibilityRole="button"
            >
              <Ionicons name="airplane-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.travelChipText}>
                {t('travelCurrency.using', { currency: rememberedCurrency, base: baseCurrencyCode })}
              </Text>
            </TouchableOpacity>
          )}

          {travel.suggestion && (
            <View style={styles.travelChip}>
              <TouchableOpacity
                style={styles.travelChipMain}
                onPress={() => {
                  setCurrencyCode(travel.suggestion!.currency);
                  travel.accept();
                }}
                accessibilityRole="button"
              >
                <Ionicons name="airplane-outline" size={16} color={theme.colors.primary} />
                <Text style={styles.travelChipText}>
                  {t('travelCurrency.prompt', {
                    country: countryDisplayName(travel.suggestion.countryCode),
                    currency: travel.suggestion.currency,
                  })}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={travel.dismiss}
                accessibilityRole="button"
                accessibilityLabel={t('travelCurrency.dismiss', { country: countryDisplayName(travel.suggestion.countryCode) })}
                hitSlop={8}
              >
                <Ionicons name="close" size={16} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
          )}

          {showCurrencyPicker && (
            <View style={styles.pickerContainer}>
              {SUPPORTED_CURRENCIES.map((currency) => (
                <TouchableOpacity
                  key={currency.code}
                  style={[
                    styles.pickerItem,
                    currencyCode === currency.code && styles.pickerItemSelected,
                  ]}
                  onPress={() => {
                    setCurrencyCode(currency.code);
                    setShowCurrencyPicker(false);
                  }}
                >
                  <Text style={styles.pickerSymbol}>{currency.symbol}</Text>
                  <Text style={styles.pickerLabel}>{currency.name}</Text>
                  {currencyCode === currency.code && (
                    <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Trip Expense Split (Group Trip Wallet, trip accounts only).
              Gated on tripMembers.length > 0 (not just isTripAccount) —
              tripMembers comes from an async loadMembers() call, and
              TripExpenseSplitPicker seeds its selection from `members` only
              once at mount, so mounting it before members resolve would
              silently leave `shares` empty forever. Mirrors the same gate
              in ExpenseDetailsCard.tsx. */}
          {isTripAccount && tripMembers.length > 0 && (
            <TripExpenseSplitPicker
              members={tripMembers}
              totalAmount={parseAmountExpression(amount) || 0}
              onChange={(nextSplitType, nextShares) => {
                setSplitType(nextSplitType);
                setShares(nextShares);
              }}
            />
          )}

          {/* Description */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('expenseNew.description')}</Text>
            <TextInput
              style={styles.textInput}
              value={description}
              onChangeText={setDescription}
              placeholder={t('expenseNew.descriptionPlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
            />
          </View>

          {/* Merchant */}
          <View style={styles.fieldContainer}>
            <MerchantInput value={merchant} onChangeText={setMerchant} />
          </View>

          {/* Date — pre-filled with today; tap to backdate */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('expenseNew.date')}</Text>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.dateButtonText}>
                {formatDate(date, undefined, getIntlLocale())}
              </Text>
            </TouchableOpacity>
            {showDatePicker && (
              <DatePicker
                value={date}
                onChange={(selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}
          </View>

          {/* Category */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>{t('expenseNew.category')}</Text>
            <View style={styles.categoryGrid}>
              {sortCategoriesAsTree(getExpenseCategories()).map(({ category: cat, depth }) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    depth === 1 && styles.childCategoryChip,
                    selectedCategory === cat.id && cat.color && {
                      backgroundColor: cat.color,
                      borderColor: cat.color,
                    },
                  ]}
                  onPress={() =>
                    setSelectedCategory(selectedCategory === cat.id ? '' : cat.id)
                  }
                >
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={[
                      styles.categoryChipText,
                      selectedCategory === cat.id && {
                        color: getContrastTextColor(cat.color),
                        fontWeight: '600',
                      },
                    ]}
                  >
                    {getCategoryDisplayName(cat, t)}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.categoryChip, styles.addCategoryChip]}
                onPress={() => setShowCreateCategory(true)}
              >
                <Ionicons name="add" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <CreateCategoryModal
            visible={showCreateCategory}
            type="expense"
            onClose={() => setShowCreateCategory(false)}
            onCreated={(categoryId) => {
              setSelectedCategory(categoryId);
              setShowCreateCategory(false);
            }}
          />

          {/* Tags */}
          <TagPicker
            selectedTagIds={selectedTagIds}
            onTagsChange={setSelectedTagIds}
            description={description}
          />

          {/* Project */}
          <ProjectPicker
            selectedProjectId={selectedProjectId}
            onProjectChange={setSelectedProjectId}
          />

          {/* For (child costs) */}
          <ChildAttributionField selection={childSelection} style={styles.fieldContainer} />

          {/* Recurring Toggle */}
          {!isDebtRepayment && !debt.isDebt && (
            <RecurringExpenseFields {...recurring} />
          )}

          {/* Debt Toggle */}
          <DebtExpenseFields
            {...debt}
            isDebtRepayment={isDebtRepayment}
            repaymentContactName={initial?.debtContactName}
          />

          {/* Category Split */}
          <CategorySplitSection
            {...categorySplit}
            totalAmount={parseAmountExpression(amount) || 0}
            currencyCode={currencyCode}
          />
        </ScrollView>

        {/* Submit Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.submitButton, (isSubmitting || isAmountExpressionInvalid(amount)) && styles.submitButtonDisabled]}
            onPress={() => handleSubmit()}
            disabled={isSubmitting || isAmountExpressionInvalid(amount)}
          >
            <Ionicons name="checkmark" size={22} color={theme.colors.textInverse} />
            <Text style={styles.submitButtonText}>
              {isSubmitting ? t('expenseNew.saving') : t('expenseNew.saveExpense')}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing[6],
  },
  amountContainer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: theme.spacing[8],
    paddingVertical: theme.spacing[4],
  },
  travelChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  travelChipMain: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  travelChipText: { flex: 1, fontFamily: fontFamilies.regular, fontSize: 14, color: theme.colors.textPrimary },
  currencyButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    marginRight: theme.spacing[3],
    gap: theme.spacing[1],
  },
  currencyText: {
    fontSize: 24,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  amountInput: {
    fontSize: 48,
    fontFamily: fontFamilies.bold,
    color: theme.colors.textPrimary,
    minWidth: 120,
    textAlign: 'center' as const,
  },
  pickerContainer: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing[6],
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
  fieldContainer: {
    marginBottom: theme.spacing[6],
  },
  fieldLabel: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  textInput: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  categoryGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  categoryChip: {
    width: '31%' as const,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  childCategoryChip: { marginLeft: theme.spacing[3] },
  addCategoryChip: {
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  categoryChipText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  footer: {
    padding: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    gap: theme.spacing[2],
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    ...theme.textStyles.h3,
    color: theme.colors.textInverse,
  },
  dateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[4],
    paddingHorizontal: theme.spacing[4],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
  },
  dateButtonText: {
    fontSize: 16,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.medium,
  },
});
