import { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { showAlert } from '@/utils/alert';
import { parseAmountExpression, isAmountExpressionInvalid } from '@/utils/amount';
import { AmountExpressionHelper } from '@/components/AmountExpressionHelper';
import { TipField } from './TipField';
import { PaymentMethodField } from './PaymentMethodField';
import { PrivateExpenseField } from '@/components/expenses/PrivateExpenseField';
import { usePrivateOffer } from '@/features/expenses/useCanMarkPrivate';
import { keepsPrivateChoice } from '@/features/expenses/privateExpense';
import { applyPaymentMethod, PAYMENT_METHOD_OPTIONS } from '@/features/expenses/paymentMethod';
import type { PaymentMethod } from '@budget/shared-types';
import { applyTip } from '@/features/expenses/tip';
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
import { resolveSeriesEnd } from '@/features/expenses/recurringEnd';
import { queuePostSaveHints, snapshotHintsAnswer } from '@/features/contextHints/queuePostSaveHints';
import { useAuthStore } from '@/stores/authStore';
import { detectUnusualAmount } from '@/features/expenses/unusualAmount';
import { useUnusualAmountSettingsStore } from '@/stores/unusualAmountSettingsStore';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useTagStore } from '@/stores/tagStore';
import { useProjectStore } from '@/stores/projectStore';
import { TagPicker } from '@/components/TagPicker';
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
import { usePetCostDraft } from '@/hooks/usePetCostDraft';
import { useVehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import { useUtilityReadingDraft } from '@/hooks/useUtilityReadingDraft';
import { ConcernsBlock } from '@/components/expenses/detail/ConcernsBlock';
import { UtilityReadingFields } from '@/components/expenses/detail/CostFields';
import {
  AddMoreCard,
  AmountCard,
  FormCard,
  LocationCard,
  MainRowsCard,
  type FormPlace,
} from '@/components/expenses/form/FormParts';
import { attachNewExpenseLinks } from '@/features/expenses/attachNewExpenseLinks';
import { TravelCurrencyChips } from './TravelCurrencyChips';
import { useExpenseDraft, readResumedDraft } from '@/hooks/useExpenseDraft';
import { expenseDraftScopeKey } from '@/stores/expenseDraftStore';
import { insertSplit } from '@/db/splitRepository';
import { snapshotOverBudget, hapticsAfterSave } from '@/utils/haptics';
import { generateUUID } from '@budget/shared-utils';
import type { Currency, ExpenseCategorySplit, ShareType } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { CategoryPickerField } from '@/components/categories/CategoryPickerField';
import { captureCurrentLocation, type CapturedLocation } from '@/services/locationCapture';
import { trackAction } from '@/services/telemetry';
import { useTravelCurrencyStore } from '@/features/travelCurrency/travelCurrencyStore';
import { useTravelCurrencySuggestion, rememberedTravelCurrency } from '@/hooks/useTravelCurrencySuggestion';
import { maybeAskForReview } from '@/features/review/maybeAskForReview';
import { MIN_TRANSACTIONS_AFTER_MANUAL_SAVE } from '@/features/review/shouldAskForReview';
import { useCaptureSuggestionStore } from '@/stores/captureSuggestionStore';
import { hasUsedFasterCapture } from '@/features/captureSuggestion/captureSuggestion';
import { AttachedReceiptPreview } from './AttachedReceiptPreview';
import { peekAttachment, persistableAttachment } from '@/features/receipt/manualAttachment';
import { encodeAttachment } from '@/features/receipt/encodeAttachment';
import { releaseAttachment } from '@/features/receipt/keepAttachment';
import { releaseQueued } from '@/features/receiptQueue/releaseQueued';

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
  recurringEndsOn?: string;
  /** Prefilled "Paid by" (a scanned receipt or a captured bank push); any other value is ignored. */
  paymentMethod?: string;
  paymentCard?: string;
  /** `1` = reopen the stored unfinished draft. */
  resumeDraft?: string;
  /** `1` = a receipt-scan hand-off, kept as a draft even before the user edits it. */
  fromScan?: string;
  /** A file the scan could not read, waiting in the `manualAttachment` hand-off. */
  attachmentId?: string;
};

interface ExpenseCreateFormProps {
  initial?: ExpenseCreatePrefill;
  onDone: () => void;
}

export function ExpenseCreateForm({ initial: rawInitial, onDone }: ExpenseCreateFormProps) {
  // A resumed draft brings its own hand-off context and the typed values.
  const [resumed] = useState(() => readResumedDraft(rawInitial));
  // A prefill naming a series is completed from that series' latest expense once.
  const [initial] = useState(
    () =>
      resumed?.prefill ??
      resolveRecurringPrefill(
        rawInitial,
        useExpenseStore.getState().expenses,
        useCategoryStore.getState().categories,
      ),
  );
  const [draftValues] = useState(() => resumed?.values);
  const [attachment, setAttachment] = useState(() =>
    resumed ? (resumed.values.attachment ?? null) : peekAttachment(rawInitial?.attachmentId),
  );
  // Kept apart from `attachment`: removing the photo from the form does not un-save the receipt.
  const [queuedReceiptId] = useState(attachment?.queuedId);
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
  const { loadCategories, isInitialized: categoriesInitialized } = useCategoryStore();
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
  // `undefined` = follow the GPS fix; a place = picked by hand; null = taken off. A resumed draft
  // keeps the place it was entered at; the fix then only feeds the currency nudge.
  const [place, setPlace] = useState<FormPlace | null | undefined>(
    resumed ? (resumed.values.location ?? null) : undefined,
  );
  const [placeTouched, setPlaceTouched] = useState(draftValues?.placeTouched ?? false);
  const [pickingPlace, setPickingPlace] = useState(false);
  const shownPlace = place === undefined ? gpsFix : place;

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
  const [splitType, setSplitType] = useState<ShareType>(draftValues?.splitType ?? 'equal');
  const [shares, setShares] = useState<TripExpenseShareValue[]>(draftValues?.shares ?? []);

  const [amount, setAmount] = useState(draftValues?.amount ?? (initial?.amount || ''));
  const [tipText, setTipText] = useState(draftValues?.tipText ?? '');
  const [payMethod, setPayMethod] = useState<PaymentMethod | null>(() => {
    if (draftValues) return draftValues.payMethod;
    return (PAYMENT_METHOD_OPTIONS as readonly string[]).includes(initial?.paymentMethod ?? '')
      ? (initial!.paymentMethod as PaymentMethod)
      : null;
  });
  const [payCard, setPayCard] = useState(() => draftValues?.payCard ?? initial?.paymentCard ?? '');
  const [description, setDescription] = useState(draftValues?.description ?? (initial?.description || ''));
  const [merchant, setMerchant] = useState(draftValues?.merchant ?? (initial?.merchant || ''));
  const [selectedCategory, setSelectedCategory] = useState(draftValues?.categoryId ?? (initial?.categoryId || ''));
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(draftValues?.tagIds ?? []);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(draftValues?.projectId ?? null);
  // A remembered travel currency preselects only while the "Using X" chip below says so,
  // so the user can always see and undo it (e.g. after flying home).
  const [rememberedCurrency] = useState<Currency | null>(() =>
    initial?.currencyCode || draftValues ? null : (rememberedTravelCurrency(currentAccount?.id) as Currency | null),
  );
  const [currencyCode, setCurrencyCode] = useState<Currency>(
    draftValues?.currencyCode || (initial?.currencyCode as Currency) || rememberedCurrency || user?.currencyCode || 'USD',
  );
  const baseCurrencyCode = (user?.currencyCode || 'USD') as Currency;
  const showRememberedChip =
    !!rememberedCurrency && rememberedCurrency !== baseCurrencyCode && currencyCode === rememberedCurrency;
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
    const iso = draftValues?.date ?? initial?.date;
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d.getTime()) ? d : new Date();
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Recurring, debt, and manual-category-split sub-forms are independently
  // evolving concerns extracted out of this screen's state (tech-debt
  // expense-new-screen-god-file) — each owns its own hook + presentational
  // component; handleSubmit below still reads their values directly.
  const recurring = useRecurringExpenseFields(
    draftValues
      ? {
          isRecurring: draftValues.isRecurring,
          recurringPeriod: draftValues.recurringPeriod,
          endsMode: draftValues.endsMode,
          endsDate: draftValues.endsDate ? new Date(draftValues.endsDate) : undefined,
          endsCount: draftValues.endsCount,
        }
      : initial?.recurringId
      ? { isRecurring: true, recurringPeriod: parseRecurringPeriod(initial.recurringPeriod) ?? 'monthly' }
      : undefined,
  );

  const isDebtRepayment = initial?.isDebtRepayment === 'true';
  const debt = useDebtExpenseFields({
    isDebt: draftValues?.isDebt ?? initial?.isDebt === 'true',
    debtContactName: draftValues?.debtContactName ?? initial?.debtContactName,
    debtDueDate: draftValues?.debtDueDate ? new Date(draftValues.debtDueDate) : null,
  });

  const categorySplit = useCategorySplitEditor(draftValues?.splits);

  const [isPrivate, setIsPrivate] = useState(draftValues?.isPrivate ?? false);
  const [privateUntil, setPrivateUntil] = useState<string | null>(draftValues?.privateUntil ?? null);
  const offer = usePrivateOffer();
  // Debts and recurring series show themselves to other people by design (the server refuses).
  const showPrivate = keepsPrivateChoice(offer, isPrivate) && !debt.isDebt && !isDebtRepayment && !recurring.isRecurring;

  // Online-only links, written after the expense itself has reached the server.
  const pet = usePetCostDraft(undefined, draftValues?.pet);
  const car = useVehicleCostDraft(undefined, draftValues?.car);
  const reading = useUtilityReadingDraft(undefined, draftValues?.reading);

  // Optional parts opened from the "Add" row; one that already holds something is always drawn.
  const [opened, setOpened] = useState<readonly ('payment' | 'tip' | 'tags')[]>([]);
  const open = (part: (typeof opened)[number]) => setOpened((list) => [...list, part]);
  const close = (part: (typeof opened)[number]) => setOpened((list) => list.filter((x) => x !== part));

  // Child costs: the "For" row. A new expense has no receipt lines, so there is
  // nothing to replace — the children are attributed right after the save.
  const childSelection = useExpenseChildSelection(undefined, draftValues?.childIds);

  const draft = useExpenseDraft({
    scopeKey: expenseDraftScopeKey(user?.id, currentAccount?.id),
    resumed: !!resumed,
    // A file is worth keeping before anything is typed, like a paid-for scan.
    keepUntouched: initial?.fromScan === '1' || !!initial?.attachmentId,
    prefill: initial ?? {},
    values: {
      amount,
      tipText,
      payMethod,
      payCard,
      description,
      merchant,
      categoryId: selectedCategory,
      tagIds: selectedTagIds,
      projectId: selectedProjectId,
      currencyCode,
      date: date.toISOString(),
      isPrivate,
      privateUntil,
      isRecurring: recurring.isRecurring,
      recurringPeriod: recurring.recurringPeriod,
      endsMode: recurring.endsMode,
      endsDate: recurring.endsDate.toISOString(),
      endsCount: recurring.endsCount,
      isDebt: debt.isDebt,
      debtContactName: debt.debtContactName,
      debtDueDate: debt.debtDueDate ? debt.debtDueDate.toISOString() : null,
      splits: categorySplit.pendingSplits,
      splitType,
      shares,
      excludedMemberIds: shares.length
        ? tripMembers.filter((m) => !shares.some((s) => s.userId === m.userId)).map((m) => m.userId)
        : (draftValues?.excludedMemberIds ?? []),
      location: shownPlace,
      placeTouched,
      childIds: childSelection.selected,
      pet: pet.values,
      car: car.values,
      reading: reading.values,
      attachment: persistableAttachment(attachment),
    },
  });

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

  const handleSubmit = async (opts?: {
    amountOverride?: number;
    skipUnusualCheck?: boolean;
    skipAttachment?: boolean;
  }) => {
    const billAmount = opts?.amountOverride ?? parseAmountExpression(amount);
    // The stored amount is the TOTAL paid (bill + tip); the tip is recorded on its own.
    const { amount: numericAmount, tipAmount } = applyTip(
      billAmount > 0 ? billAmount : 0,
      parseFloat(tipText.replace(',', '.')) || 0,
    );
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

    // A form opened for an existing series carries that series' end; a new one resolves the choice.
    const recurringEndsOn = !recurring.isRecurring
      ? undefined
      : initial?.recurringId
        ? initial.recurringEndsOn
        : resolveSeriesEnd(recurring, date, recurring.recurringPeriod, -1);
    if (recurring.isRecurring && !initial?.recurringId && recurringEndsOn === undefined) {
      trackAction('expense_manual', 'failed');
      showAlert(t('common.error'), t('recurring.endsCountInvalid'));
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

    const invalidLink = car.invalidMessage ?? reading.invalidMessage;
    if (invalidLink) {
      trackAction('expense_manual', 'failed');
      showAlert(t('common.error'), invalidLink);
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
                void handleSubmit({ ...opts, amountOverride: unusual.suggestion, skipUnusualCheck: true });
              },
            },
            {
              text: t('unusualAmount.keep'),
              style: 'cancel',
              onPress: () => void handleSubmit({ ...opts, skipUnusualCheck: true }),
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

      let receiptFields: Awaited<ReturnType<typeof encodeAttachment>> = {};
      if (attachment && !opts?.skipAttachment) {
        try {
          receiptFields = await encodeAttachment(attachment);
        } catch (e) {
          // Never save without the proof unless the user says so.
          console.warn('[ExpenseCreateForm] attached file not read:', e instanceof Error ? e.message : String(e));
          showAlert(t('common.error'), t('expenseNew.attachmentReadFailed'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('expenseNew.saveWithoutFile'),
              onPress: () => void handleSubmit({ ...opts, skipUnusualCheck: true, skipAttachment: true }),
            },
          ]);
          return;
        }
      }

      // The hints answer as it stands BEFORE this write (H3/H5 must never decide from a later one).
      const hintsBefore = snapshotHintsAnswer();
      const overBudgetBefore = snapshotOverBudget();
      const newExpense = await addExpense({
        userId: user?.id || '',
        amount: numericAmount,
        tipAmount,
        ...applyPaymentMethod(payMethod, payCard),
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
        recurringEndsOn,
        isDebt: debt.isDebt && !isDebtRepayment,
        isDebtRepayment,
        debtContactName: (debt.isDebt || isDebtRepayment) ? debt.debtContactName.trim() || undefined : undefined,
        debtDueDate: debt.isDebt && debt.debtDueDate ? debt.debtDueDate : undefined,
        relatedDebtIncomeId: isDebtRepayment ? initial?.relatedDebtIncomeId : undefined,
        splits: splitsPayload,
        ...(showPrivate && isPrivate ? { isPrivate: true, privateUntil } : {}),
        ...(isTripAccount ? { splitType, shares } : {}),
        location: (place === undefined ? gpsLocationRef.current : place) ?? undefined,
        ...receiptFields,
      });
      // The expense exists from here on: a later failure must not leave a draft that re-creates it.
      draft.release();
      if (attachment) releaseAttachment(attachment);
      if (queuedReceiptId) releaseQueued(queuedReceiptId, newExpense.id);
      hapticsAfterSave(overBudgetBefore);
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

      // Not awaited: the links wait for the expense's own create to land on the server.
      void attachNewExpenseLinks({
        expenseId: newExpense.id,
        date,
        childIds: childSelection.selected,
        childrenLabel: t('children.forLabel'),
        childrenFailed: t('children.assignFailed'),
        drafts: [
          { name: t('vehicles.carSection'), draft: car },
          { name: t('pets.expenseSection'), draft: pet },
          { name: t('utilities.reading.title'), draft: reading },
        ]
          .filter(({ draft: link }) => link.values !== null)
          .map(({ name, draft: link }) => ({ name, save: link.save })),
      }).then(({ failed, offers }) => {
        if (failed.length > 0) {
          showAlert(t('common.error'), [t('expenseDetail.linksNotSaved'), ...failed].join('\n\n'));
        } else {
          offers.forEach((offer) => offer());
        }
      });

      trackAction('expense_manual', 'completed');
      // ABA-682: counts toward the one-time "faster ways" suggestion, which is
      // mounted at the root and appears over whatever screen onDone returns to.
      // Not after a failed scan: "try scanning receipts" would be a poor joke then.
      if (!attachment) {
        useCaptureSuggestionStore
          .getState()
          .recordManualSave(hasUsedFasterCapture(useExpenseStore.getState().expenses));
      }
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

  const billAmount = parseAmountExpression(amount) || 0;
  const showPayment = payMethod !== null || opened.includes('payment');
  const showTip = tipText.trim() !== '' || opened.includes('tip');
  const showTags = selectedTagIds.length > 0 || opened.includes('tags');
  const showSplit = (categorySplit.showSplitEditor && billAmount > 0) || categorySplit.pendingSplits.length >= 2;
  const canRepeat = !isDebtRepayment && !debt.isDebt;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.flex}
      >
        <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
          {attachment && (
            <AttachedReceiptPreview attachment={attachment} onRemove={() => setAttachment(null)} />
          )}

          {/* Debt repayment banner (read-only) */}
          {isDebtRepayment && (
            <DebtExpenseFields {...debt} isDebtRepayment repaymentContactName={initial?.debtContactName} />
          )}

          <AmountCard
            amount={amount}
            onAmountChange={setAmount}
            currencyCode={currencyCode}
            onCurrencyChange={setCurrencyCode}
            placeholder={t('expenseNew.amountPlaceholder')}
            // With a file to read the figure from, the keyboard would cover it.
            autoFocus={!amount && !attachment}
          >
            <AmountExpressionHelper compact value={amount} onChange={setAmount} />
          </AmountCard>

          <TravelCurrencyChips
            remembered={showRememberedChip ? rememberedCurrency : null}
            baseCurrency={baseCurrencyCode}
            onUndoRemembered={() => {
              setCurrencyCode(baseCurrencyCode);
              if (currentAccount?.id) useTravelCurrencyStore.getState().forget(currentAccount.id);
            }}
            suggestion={travel.suggestion}
            onAccept={() => {
              setCurrencyCode(travel.suggestion!.currency);
              travel.accept();
            }}
            onDismiss={travel.dismiss}
          />

          {/* Trip split. Gated on tripMembers.length, not just isTripAccount: the members load
              asynchronously and the picker seeds its selection from them once, at mount, so mounting
              it earlier would leave `shares` empty forever. Same gate as ExpenseDetailsCard. */}
          {isTripAccount && tripMembers.length > 0 && (
            <FormCard>
              <TripExpenseSplitPicker
                members={tripMembers}
                totalAmount={billAmount}
                initialSplitType={draftValues?.splitType}
                initialShares={draftValues?.shares}
                onChange={(nextSplitType, nextShares) => {
                  setSplitType(nextSplitType);
                  setShares(nextShares);
                }}
              />
            </FormCard>
          )}

          <MainRowsCard
            description={description}
            onDescriptionChange={setDescription}
            descriptionPlaceholder={t('expenseNew.descriptionPlaceholder')}
            merchant={merchant}
            onMerchantChange={setMerchant}
            date={date}
            onDateChange={setDate}
          >
            {/* The frequent-category chips, not the edit form's row: here a category is always chosen,
                and one tap beats two. */}
            <View style={styles.category}>
              <CategoryPickerField
                type="expense"
                label={t('expenseNew.category')}
                value={selectedCategory}
                onChange={setSelectedCategory}
              />
            </View>
          </MainRowsCard>

          <ConcernsBlock
            childSelection={childSelection}
            pet={pet}
            car={car}
            projectId={selectedProjectId}
            onProjectChange={setSelectedProjectId}
          />

          {showPayment && (
            <FormCard
              title={t('paymentMethod.label')}
              onRemove={() => {
                setPayMethod(null);
                setPayCard('');
                close('payment');
              }}
            >
              <PaymentMethodField bare method={payMethod} card={payCard} onMethod={setPayMethod} onCard={setPayCard} />
            </FormCard>
          )}

          {showTip && (
            <FormCard
              title={t('tip.label')}
              onRemove={() => {
                setTipText('');
                close('tip');
              }}
            >
              <TipField bill={billAmount} value={tipText} onChange={setTipText} />
            </FormCard>
          )}

          {showTags && (
            <FormCard
              title={t('tags.title')}
              onRemove={() => {
                setSelectedTagIds([]);
                close('tags');
              }}
            >
              <TagPicker selectedTagIds={selectedTagIds} onTagsChange={setSelectedTagIds} description={description} />
            </FormCard>
          )}

          <LocationCard
            location={shownPlace}
            onChange={(next) => {
              setPlace(next);
              setPlaceTouched(true);
            }}
            pickerOpen={pickingPlace}
            setPickerOpen={setPickingPlace}
          />

          {reading.isOpen && (
            <FormCard title={t('utilities.reading.title')} onRemove={() => reading.setOpen(false)}>
              <UtilityReadingFields
                draft={reading}
                currencyCode={currencyCode}
                onBill={({ bill }) => {
                  // Only what is still empty: a typed value is the user's own.
                  const sameCurrency = !bill.currencyCode || bill.currencyCode === currencyCode;
                  if (bill.totalAmount !== null && sameCurrency) setAmount((v) => v.trim() || String(bill.totalAmount));
                  if (bill.provider) setMerchant((v) => v.trim() || (bill.provider ?? ''));
                }}
              />
            </FormCard>
          )}

          {canRepeat && recurring.isRecurring && (
            <FormCard>
              <RecurringExpenseFields {...recurring} firstDate={initial?.recurringId ? undefined : date} />
            </FormCard>
          )}

          {debt.isDebt && !isDebtRepayment && (
            <FormCard>
              <DebtExpenseFields {...debt} isDebtRepayment={false} />
            </FormCard>
          )}

          {showSplit && (
            <FormCard>
              <CategorySplitSection {...categorySplit} totalAmount={billAmount} currencyCode={currencyCode} />
            </FormCard>
          )}

          {showPrivate && isPrivate && (
            <FormCard>
              <PrivateExpenseField
                isPrivate={isPrivate}
                privateUntil={privateUntil}
                onChange={(on, until) => {
                  setIsPrivate(on);
                  setPrivateUntil(until);
                }}
              />
            </FormCard>
          )}

          <AddMoreCard
            chips={[
              !showPayment && {
                key: 'payment',
                icon: 'card-outline',
                label: t('paymentMethod.label'),
                onPress: () => open('payment'),
              },
              !showTags && {
                key: 'tags',
                icon: 'pricetags-outline',
                label: t('tags.title'),
                onPress: () => open('tags'),
              },
              !showTip && { key: 'tip', icon: 'cash-outline', label: t('tip.label'), onPress: () => open('tip') },
              !shownPlace && {
                key: 'location',
                icon: 'location-outline',
                label: t('location.title'),
                onPress: () => setPickingPlace(true),
              },
              !reading.isOpen && {
                key: 'reading',
                icon: 'flash-outline',
                label: t('utilities.consumption'),
                onPress: () => reading.setOpen(true),
              },
              canRepeat &&
                !recurring.isRecurring && {
                  key: 'repeat',
                  icon: 'repeat-outline',
                  label: t('recurring.repeat'),
                  onPress: () => recurring.setIsRecurring(true),
                },
              !showSplit && {
                key: 'split',
                icon: 'git-branch-outline',
                label: t('splits.splitExpense'),
                // There is nothing to divide before the amount is typed.
                disabled: !(billAmount > 0),
                onPress: () => categorySplit.setShowSplitEditor(true),
              },
              !debt.isDebt &&
                !isDebtRepayment &&
                !recurring.isRecurring && {
                  key: 'debt',
                  icon: 'people-outline',
                  label: t('debt.lendMoney'),
                  onPress: () => debt.setIsDebt(true),
                },
              showPrivate &&
                !isPrivate && {
                  key: 'private',
                  icon: 'eye-off-outline',
                  label: t('privateExpense.toggle'),
                  onPress: () => setIsPrivate(true),
                },
            ]}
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
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing[4],
    gap: theme.spacing[3.5],
  },
  category: { paddingVertical: theme.spacing[3] },
  footer: {
    padding: theme.spacing[4],
    backgroundColor: theme.colors.surface,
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
});
