import { receiptDiscountWithLines } from '@/features/expenses/itemDiscount';
import type { PaymentMethod } from '@budget/shared-types';
import { applyPaymentMethod } from '@/features/expenses/paymentMethod';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { showAlert } from '@/utils/alert';
import { api } from '@/services/api';
import { rememberFuelVehicle } from '@/features/vehicles/receiptFuel';
import { waitForServerCreate } from '@/features/expenses/waitForServerCreate';
import { useAccountStore } from '@/stores/accountStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { queuePostSaveHints, snapshotHintsAnswer } from '@/features/contextHints/queuePostSaveHints';
import { useAuthStore } from '@/stores/authStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useShoppingListStore } from '@/stores/shoppingListStore';
import { resolveProposedCategories } from '@/features/receipt/resolveProposedCategories';
import { buildReceiptPrefill } from '@/features/receipt/receiptPrefill';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';
import { compressAndEncodeImage } from '@/features/receipt/receiptImage';
import { captureCurrentLocation, type CapturedLocation } from '@/services/locationCapture';
import { offerNotifications } from '@/features/notifications/notificationOffer';
import { maybeAskForReview } from '@/features/review/maybeAskForReview';
import { offerPriceSharing } from '@/features/communityPrices/offerPriceSharing';
import { attributeNewReceiptLines } from '@/features/children/attributeNewExpense';
import type { ReceiptItem, ScannedReceipt } from '@/features/receipt/useReceiptScanner';
import type { ReceiptCategorySplit } from '@budget/shared-utils';
import type { Currency, ReceiptImagePart } from '@budget/shared-types';
import type { ScanPart } from '@/features/receipt/receiptParts';
import { offerAttachment, type ManualAttachment } from '@/features/receipt/manualAttachment';
import { buildFirstReceiptResult, isFirstReceipt, type FirstReceiptResult } from '@/features/receipt/firstReceipt';
import { markFirstReceiptShown, wasFirstReceiptShown } from '@/features/receipt/firstReceiptSeen';
import type { FirstReceiptActions } from '@/components/receipt/FirstReceiptResult';
import { displayCategoryName } from '@/utils/categoryDisplayName';

interface UseReceiptSaveParams {
  scannedReceipt: ScannedReceipt | null;
  merchant: string;
  /** "Paid by" as shown in the confirm card: prefilled from the scan, editable. */
  paymentMethod?: PaymentMethod | null;
  paymentCard?: string;
  saveImage: boolean;
  imageUri: string | null;
  isPdf: boolean;
  /**
   * Long receipt: every photo read in the scan, top to bottom (`parts[0]` is
   * `imageUri`). Two or more are saved together as one receipt; empty or one
   * part saves exactly as a single photo.
   */
  parts?: ScanPart[];
  /** The user's edited line items (ABA receipt-line-item-editing) — from
   * `useReceiptCategorySplit`'s `items`, NOT `scannedReceipt.receiptItems`,
   * which stays the untouched original OCR read. */
  items: ReceiptItem[];
  currentSplits: ReceiptCategorySplit[];
  itemCategories: Record<number, string | null>;
  proposedNamesToCreate: string[];
  /** Child costs: line index -> child picked on the confirm card, written after save. */
  itemChildren?: Record<number, string | null>;
  /**
   * The bank-captured expense (push or statement import) the user chose to
   * merge this receipt into on the confirm card; undefined saves a new row
   * beside it, exactly as before.
   */
  mergeWithExpenseId?: string;
  /** Resets the whole scan (scanner state + split state + confirm UI). */
  onReset: () => void;
  /**
   * Called right after a successful save, before the result alert is shown.
   * Lets the screen track a batch-scanning session (ABA
   * batch-receipt-scan-session) without this hook owning any session state
   * itself — omit it and the alert is byte-identical to before.
   */
  onSaved?: () => { count: number; isCheckpoint: boolean };
  /** A fill-up to log against the saved expense (litres read from the receipt, odometer typed). */
  fuelLog?: { vehicleId: string; litres: number; odometerKm: number } | null;
  /**
   * How this flow finishes once the user picks "Done" on the success alert.
   * Defaults to `router.back()` — the routed screen's behaviour, unchanged.
   *
   * A host that is NOT a route must override it: on the desktop dashboard this
   * flow runs inside a dialog over a screen the user is already on, so
   * `router.back()` there would pop whatever route the dashboard itself sits
   * in and take them somewhere they never asked to go.
   */
  onDone?: () => void;
  /**
   * Where "Edit" hands the scan off for a full manual edit. Defaults to
   * `router.push('/expense/new', prefill)` — again the routed behaviour.
   *
   * The dialog host passes the same prefill to `ExpenseCreateForm`'s `initial`
   * prop instead, so the hand-off happens without leaving the dashboard. Both
   * destinations build the object from one place (`buildReceiptPrefill`), so
   * they cannot drift on what "Edit" carries over.
   */
  onEdit?: (prefill: ExpenseCreatePrefill) => void;
  /**
   * Share-to-capture queue (spec 2026-09-26-share-to-capture-design). When
   * present, the success alert offers "Next" (more shared files wait) or
   * "Done" instead of "Scan another" — a shared file has no camera to go back
   * to. Omitted, the alert is exactly as before.
   */
  queue?: { hasNext: boolean; onNext: () => void };
  /**
   * Called with the created expense right after `addExpense` resolved - the e-mail
   * inbox (ABA-644) confirms its item against `expense.id` (the client id). Omitted
   * by every other host.
   */
  onExpenseCreated?: (expense: { id: string }) => void;
  /** The expense date when the receipt prints none; today without it. */
  fallbackDate?: Date;
  /**
   * A receipt read from the offline queue: "Edit" carries its photos to the manual
   * form. Read before `onReset`, which removes them from the queue.
   */
  editAttachment?: () => ManualAttachment | null;
  /**
   * ABA-1126: the user's first saved receipt is handed here instead of to the result alert, once.
   * Omitted by the flows that have no "Scan another" (share, offline queue, e-mail).
   */
  onFirstReceipt?: (result: FirstReceiptResult, actions: FirstReceiptActions) => void;
}

/**
 * Owns the two ways a scanned receipt leaves `app/expense/receipt.tsx`
 * (ABA-448): saved as an expense (`handleConfirmExpense`) or handed off to
 * the manual form for a bigger edit (`handleEditExpense`). Extracted out of
 * the screen with no change in behavior — the inline comments, carried over
 * verbatim, document invariants (proposed-category creation only on save,
 * GPS-vs-scanned-location precedence, resetting scan state before
 * navigating away) that are easy to break on a casual edit.
 */
/**
 * How long the fuel log waits for the expense create (receipt image included)
 * to reach the server before giving up and reporting the failure.
 */
const FUEL_LOG_CREATE_TIMEOUT_MS = 60_000;

export function useReceiptSave({
  scannedReceipt,
  merchant,
  paymentMethod = null,
  paymentCard = '',
  saveImage,
  imageUri,
  isPdf,
  parts,
  items: editedItems,
  currentSplits,
  itemCategories,
  proposedNamesToCreate,
  itemChildren,
  mergeWithExpenseId,
  onReset,
  onSaved,
  fuelLog,
  onDone,
  onEdit,
  queue,
  onExpenseCreated,
  fallbackDate,
  editAttachment,
  onFirstReceipt,
}: UseReceiptSaveParams) {
  const { t } = useTranslation();
  const { addExpense } = useExpenseStore();
  const { user } = useAuthStore();

  // One save per scan: a second tap on the confirm button (or a tap after a
  // late alert covered the success alert) must never create a second expense.
  // Released on failure and whenever a new scan replaces this one.
  const savingRef = useRef(false);
  useEffect(() => {
    savingRef.current = false;
  }, [scannedReceipt]);

  const gpsLocationRef = useRef<CapturedLocation | null>(null);
  useEffect(() => {
    captureCurrentLocation({ askPermission: true }).then((loc) => { gpsLocationRef.current = loc; });
  }, []);

  const handleConfirmExpense = async () => {
    if (!scannedReceipt) return;
    if (savingRef.current) return;
    savingRef.current = true;

    try {
      // Parse date if available
      // Use "T12:00:00" to parse as local time and avoid timezone date shift
      let expenseDate = fallbackDate ?? new Date();
      if (scannedReceipt.date) {
        const parsedDate = new Date(scannedReceipt.date + 'T12:00:00');
        if (!isNaN(parsedDate.getTime())) {
          expenseDate = parsedDate;
        }
      }

      // Proposals become real categories only here — a scan the user abandons
      // must leave the account exactly as it found it. createCategory is
      // idempotent on (name, type) and offline-first.
      const resolveKey = await resolveProposedCategories(proposedNamesToCreate, (name) =>
        useCategoryStore.getState().createCategory(name, 'expense', '🏷️'),
      );

      // Prepare receipt items — from the user's edited list (ABA
      // receipt-line-item-editing), not the original OCR read. Sent as
      // `undefined` (not `[]`) when there are none, matching the prior
      // behavior of the optional-chained scannedReceipt.receiptItems read.
      const items = editedItems.length
        ? editedItems.map((item, index) => ({
            description: item.description,
            canonicalName: item.canonicalName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            lineDiscount: item.lineDiscount,
            sortOrder: index,
            categoryId: resolveKey(itemCategories[index]),
          }))
        : undefined;

      // Compress and encode receipt image if checkbox is checked (not for PDFs)
      // A long receipt stores every part, each compressed the same way, or
      // none of them: a receipt missing a middle part would read as whole.
      let receiptImageBase64: string | undefined;
      let receiptImageParts: ReceiptImagePart[] | undefined;
      if (saveImage && imageUri && !isPdf) {
        try {
          receiptImageBase64 = await compressAndEncodeImage(imageUri);
          if (parts && parts.length > 1) {
            const rest: ReceiptImagePart[] = [];
            for (const p of parts.slice(1)) {
              rest.push({ imageBase64: await compressAndEncodeImage(p.uri), mimeType: 'image/jpeg' });
            }
            receiptImageParts = rest;
          }
        } catch (e) {
          console.error('Failed to compress receipt image:', e);
          receiptImageBase64 = undefined;
          receiptImageParts = undefined;
        }
      }

      // Resolve category suggestion (name string) to a local category ID
      let resolvedCategoryId = scannedReceipt.categoryId || undefined;
      if (!resolvedCategoryId && scannedReceipt.categorySuggestion) {
        const matched = useCategoryStore.getState().getCategoryByName(scannedReceipt.categorySuggestion, 'expense');
        resolvedCategoryId = matched?.id;
      }

      // The hints answer as it stands BEFORE this write (H3/H5 must never decide from a later one).
      const hintsBefore = snapshotHintsAnswer();
      // Also read before the write: afterwards this very receipt is in the store.
      const isFirst =
        !!onFirstReceipt &&
        !!user?.id &&
        isFirstReceipt(wasFirstReceiptShown(user.id), useExpenseStore.getState().expenses);
      const created = await addExpense({
        userId: user?.id || '',
        amount: scannedReceipt.amount,
        // Σ line discounts ≤ the receipt discount (ABA-986): a discount set on a
        // line by hand above what the scan read raises the receipt discount.
        discountAmount: receiptDiscountWithLines(scannedReceipt.discountAmount, items ?? []) ?? undefined,
        depositAmount: scannedReceipt.depositAmount ?? undefined,
        currencyCode: scannedReceipt.currencyCode as Currency,
        description: scannedReceipt.description,
        merchant: merchant.trim() || undefined,
        ...applyPaymentMethod(paymentMethod, paymentCard),
        categoryId: resolvedCategoryId,
        date: expenseDate,
        source: 'ocr',
        isRecurring: false,
        isDebt: false,
        isDebtRepayment: false,
        items,
        receiptImageBase64,
        receiptImageParts,
        receiptFingerprint: scannedReceipt.fingerprint,
        scanAttestation: scannedReceipt.scanAttestation,
        mergeWithExpenseId,
        location: scannedReceipt.location ?? gpsLocationRef.current ?? undefined,
        splits: currentSplits.length > 1
          ? currentSplits.map((s) => ({
              categoryId: resolveKey(s.categoryId) as string,
              amount: s.amount,
              percentage: s.percentage,
            }))
          : undefined,
      });

      if (created) onExpenseCreated?.(created);
      if (created) {
        // Context hints H3/H5: decided now from what the device holds; never awaited, never throws.
        queuePostSaveHints({ kind: 'expense', accountId: created.accountId, id: created.id, merchant: created.merchant, categoryId: created.categoryId }, hintsBefore);
      }

      // Child costs: lines attributed on the confirm card. Fire-and-forget like
      // the rest of the save; a failure is reported, never swallowed.
      if (created && itemChildren && Object.values(itemChildren).some(Boolean)) {
        void attributeNewReceiptLines(created.id, itemChildren)
          .then((failed) => {
            if (failed > 0) showAlert(t('common.error'), t('children.lineAttributionFailed', { count: failed }));
          })
          .catch((e) => {
            console.warn('[children] receipt line attribution failed:', e instanceof Error ? e.message : String(e));
            showAlert(t('common.error'), t('children.lineAttributionFailed', { count: Object.values(itemChildren).filter(Boolean).length }));
          });
      }

      // The rating ask rides on "Done", never on "Scan another": the user is
      // leaving satisfied, and interrupting a batch-scanning run with a system
      // sheet is exactly how a prompt earns a one-star answer. It throttles
      // itself, so calling it on every Done is safe (ABA-485).
      // Whether the user has already left the result alert. A late failure
      // alert (fuel log) must not strand them on the confirm card: on Android a
      // second alert replaces the success one, so its OK re-offers the exits.
      let exited = false;
      // One question per save: the price-sharing offer, when due, takes the rating ask's place.
      const askOnDone = () => {
        // The fuel log may still fail and say so; a question on top would hide that alert.
        if (fuelLog) return;
        if (!offerPriceSharing(scannedReceipt.scanAttestation)) {
          void offerNotifications().then((offered) => {
            if (!offered) void maybeAskForReview();
          });
        }
      };
      const finish = () => {
        exited = true;
        if (onDone) onDone();
        else router.back();
        askOnDone();
      };

      // Auto-check off any shopping-list items this receipt's own lines
      // match (ABA shopping-list-receipt-reconciliation) — reads from the
      // items list the user actually confirmed/edited, not the raw OCR read.
      // No-ops (empty `checked`) when the toggle is off, nothing matched, or
      // the receipt carries no line items.
      const reconciliation = useShoppingListStore.getState().reconcileWithReceipt(
        items?.map((item) => ({ description: item.description, canonicalName: item.canonicalName })) ?? [],
      );
      const checkedIds = reconciliation.checked.map((c) => c.id);
      // In a share queue every exit goes through the queue: the file must be
      // taken off it (and its cache copy deleted) even on the last "Done",
      // otherwise the next share would re-scan an already saved file. The
      // queue closes the screen itself once it is empty.
      const finishQueue = () => {
        exited = true;
        queue?.onNext();
        if (!queue?.hasNext) askOnDone();
      };
      const proceed = queue ? finishQueue : finish;
      const undoButton = checkedIds.length > 0
        ? [{
            text: t('receipt.undoShoppingListCheck'),
            onPress: () => {
              exited = true;
              useShoppingListStore.getState().undoReceiptReconciliation(checkedIds);
              proceed();
            },
          }]
        : [];
      const checkedLine = checkedIds.length > 0
        ? '\n\n' + t('receipt.shoppingListChecked', { count: checkedIds.length })
        : '';

      const session = onSaved?.();
      const title = session?.isCheckpoint ? t('receipt.sessionCapTitle') : t('common.success');
      const body = (session?.isCheckpoint
        ? t('receipt.sessionCapBody', { count: session.count })
        : t('receipt.success')) + checkedLine;
      const actions = queue
        ? [{ text: queue.hasNext ? t('shareIntake.next') : t('common.done'), onPress: finishQueue }]
        : [
            { text: t('receipt.scanAnother'), style: 'cancel' as const, onPress: () => { exited = true; onReset(); } },
            { text: t('common.done'), onPress: finish },
          ];
      const showResult = () => showAlert(title, body, [...undoButton, ...actions]);
      const showFirst = isFirst && !!created;
      if (showFirst && user?.id && onFirstReceipt) {
        markFirstReceiptShown(user.id);
        const catStore = useCategoryStore.getState();
        onFirstReceipt(
          buildFirstReceiptResult({
            merchant,
            date: expenseDate,
            amount: scannedReceipt.amount,
            currencyCode: scannedReceipt.currencyCode,
            discountAmount: receiptDiscountWithLines(scannedReceipt.discountAmount, items ?? []),
            items: editedItems,
            scannedItemCount: scannedReceipt.receiptItems?.length ?? 0,
            splits: currentSplits.map((s) => ({
              categoryId: resolveKey(s.categoryId) ?? null,
              categoryName: s.categoryName,
              amount: s.amount,
            })),
            categoryId: resolvedCategoryId,
            nameOf: (id) => displayCategoryName(catStore.getCategoryById(id)) || undefined,
          }),
          {
            onScanAnother: () => { exited = true; onReset(); },
            onDone: finish,
            shoppingList: checkedIds.length > 0
              ? {
                  count: checkedIds.length,
                  onUndo: () => useShoppingListStore.getState().undoReceiptReconciliation(checkedIds),
                }
              : undefined,
          },
        );
      } else {
        showResult();
      }

      // Fuel log: litres were read from the receipt, the odometer typed on the
      // confirm card. `addExpense` returns before the server create lands, and
      // the fuel-log endpoint 404s until the expense exists there — so wait for
      // the create, then write against the server PK. A failure is reported
      // because the expense itself is already saved.
      if (created && fuelLog) {
        void waitForServerCreate(created.id, FUEL_LOG_CREATE_TIMEOUT_MS)
          .then((serverId) => {
            if (!serverId) throw new Error('Expense was not created on the server');
            return api.upsertFuelLog(fuelLog.vehicleId, serverId, {
              liters: fuelLog.litres,
              odometerKm: fuelLog.odometerKm,
              isFullTank: true,
            });
          })
          .then(() => {
            const accountId = useAccountStore.getState().currentAccountId;
            if (accountId) rememberFuelVehicle(accountId, fuelLog.vehicleId);
          })
          .catch((e) => {
            console.warn('[fuel] receipt fuel log failed:', e instanceof Error ? e.message : String(e));
            showAlert(t('common.error'), t('receiptFuel.logFailed'), [
              { text: t('common.ok'), onPress: () => { if (!exited && !showFirst) showResult(); } },
            ]);
          });
      }
    } catch {
      savingRef.current = false;
      showAlert(t('common.error'), t('receipt.saveFailed'));
    }
  };

  const handleEditExpense = () => {
    if (!scannedReceipt) return;

    const prefill = buildReceiptPrefill({
      receipt: scannedReceipt,
      merchant,
      paymentMethod,
      paymentCard,
      resolveCategoryByName: (name) =>
        useCategoryStore.getState().getCategoryByName(name, 'expense')?.id,
    });
    // The scan is already paid for, so the form keeps it as a draft even if left untouched.
    const attachment = editAttachment?.() ?? null;
    const printed = scannedReceipt.date ? new Date(scannedReceipt.date + 'T12:00:00') : null;
    const params = {
      ...prefill,
      fromScan: '1',
      ...(fallbackDate
        ? { date: (printed && !isNaN(printed.getTime()) ? printed : fallbackDate).toISOString() }
        : {}),
      ...(attachment ? { attachmentId: offerAttachment(attachment) } : {}),
    };

    // Reset scan state so returning to this screen won't allow duplicate creation
    onReset();

    if (onEdit) onEdit(params);
    else router.push({ pathname: '/expense/new', params });
  };

  return { handleConfirmExpense, handleEditExpense };
}
