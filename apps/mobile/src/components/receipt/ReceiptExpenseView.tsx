import type { PaymentMethod } from '@budget/shared-types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { showAlert } from '@/utils/alert';
import { Platform, type AlertButton } from 'react-native';
import { releaseQueued } from '@/features/receiptQueue/releaseQueued';
import { getIntlLocale } from '@/i18n';
import { defaultMergeWithBank, describeDuplicateMatch, mergeableSource } from '@/features/receipt/receiptDuplicate';
import type { ReceiptDuplicateMatch } from '@budget/shared-types';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import { useTranslation } from 'react-i18next';
import { useReceiptScanner } from '@/features/receipt/useReceiptScanner';
import { isReceiptSessionCheckpoint } from '@/features/receipt/receiptScanSession';
import { useReceiptCategorySplit } from '@/hooks/useReceiptCategorySplit';
import { useReceiptSave } from '@/hooks/useReceiptSave';
import { useReceiptScanSession } from '@/hooks/useReceiptScanSession';
import { useAccountChildren } from '@/hooks/useAccountChildren';
import { productNameOf, suggestionForLine, useChildSuggestions } from '@/features/children/useChildAttribution';
import { useExpenseStore } from '@/stores/expenseStore';
import { resolveExistingMerchant } from '@/utils/merchant';
import ReceiptCaptureView from '@/components/receipt/ReceiptCaptureView';
import ReceiptConfirmCard from '@/components/receipt/ReceiptConfirmCard';
import { FirstReceiptResult, type FirstReceiptActions } from '@/components/receipt/FirstReceiptResult';
import type { FirstReceiptResult as FirstReceiptData } from '@/features/receipt/firstReceipt';
import ReceiptPartsCapture from '@/components/receipt/ReceiptPartsCapture';
import { partsTotalsMismatch } from '@/features/receipt/receiptParts';
import ItemCategorySheet from '@/components/receipt/ItemCategorySheet';
import { useCategoryStore } from '@/stores/categoryStore';
import { useStyles, type Theme } from '@/theme';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { trackAction } from '@/services/telemetry';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';
import { useShareIntakeStore } from '@/stores/shareIntakeStore';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { current, remaining } from '@/features/share-intake/shareIntakeQueue';
import { deleteSharedFile } from '@/services/shareIntake';
import { offerAttachment, type ManualAttachment } from '@/features/receipt/manualAttachment';
import { keepAttachment } from '@/features/receipt/keepAttachment';
import type { InboundReceiptDetail } from '@budget/shared-types';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useReceiptQueueStore } from '@/stores/receiptQueueStore';
import { useWaitingReceipts } from '@/features/receiptQueue/useWaitingReceipts';
import { loadQueueUris } from '@/features/receiptQueue/queueFiles';
import { MAX_QUEUED_RECEIPTS, queuedFor } from '@/features/receiptQueue/receiptQueue';
import ReceiptFuelCard from '@/components/receipt/ReceiptFuelCard';
import { useVehicles } from '@/features/vehicles/useVehicles';
import { pickFuelVehicle } from '@/features/vehicles/receiptFuel';
import { parseOdometer } from '@/features/vehicles/vehicleDisplay';

interface ReceiptExpenseViewProps {
  /**
   * Called when the user is finished with this view — from the success alert's
   * "Done" button, where the route calls `router.back()`. "Scan another"
   * deliberately does NOT call it: that path stays mounted and resets for the
   * next receipt, which is what makes this a batch-scanning session (see
   * `useReceiptScanSession`).
   */
  onDone: () => void;
  /**
   * "Edit" on the confirm card — the scan is close but the user wants the full
   * manual form. Omitted by the route, which keeps the default
   * `router.push('/expense/new', prefill)`; supplied by a dialog host, which
   * hands the same prefill straight to `ExpenseCreateForm` instead of
   * navigating off the screen the dialog is sitting on.
   */
  onEdit?: (prefill: ExpenseCreatePrefill) => void;
  /**
   * Reports whether a completed scan is sitting here unsaved, so a host that
   * can be dismissed by a stray click (Esc, a scrim) can ask before throwing
   * it away. Omitted by the route — the phone's header X has never confirmed,
   * and this must not change that.
   *
   * **Deliberately just `showConfirm`**, not "anything is happening". A scan
   * awaiting confirmation is work the user can SEE and that cost a real AI
   * request to produce; an in-flight scan or a spinner is neither, and
   * guarding those would put a confirmation in front of an ordinary cancel.
   */
  onDirtyChange?: (dirty: boolean) => void;
  /**
   * Opens a saved expense this scan duplicates (ABA-603). Omitted by the
   * route, which pushes `/expense/[id]`; a dialog host closes itself first so
   * the expense is not opened underneath it.
   */
  onOpenExpense?: (expenseId: string) => void;
  /**
   * Share-to-capture (`expense/receipt?source=share`): scan the share queue's
   * head instead of offering capture buttons, and advance through the queue on
   * save / skip. Omitted by every other host — the view is then unchanged.
   */
  shareMode?: boolean;
  /** A file dropped onto the desktop app: scanned once on mount, then the ordinary flow. */
  initialFile?: { uri: string; name: string; mimeType: string; size: number };
  /**
   * Share mode only: the route is not focused (the user went to the manual
   * form, or opened an expense on top). The next queued file waits instead of
   * scanning underneath — its alerts would pop up over the other screen.
   */
  paused?: boolean;
  /**
   * A receipt waiting in the offline queue: read it instead of offering capture.
   * After a save, "Next" moves to the following one.
   */
  queuedId?: string;
  /**
   * E-mail inbox (ABA-644): seed the confirm card from an item the server already
   * extracted instead of offering capture. The save path is the ordinary one
   * (`source: 'ocr'`, encryption through `addExpense`); `onSaved` receives the
   * created expense's client id so the host can confirm the item. "Scan another"
   * and "Scan again" do not apply - both leave through `onDone`.
   */
  inbound?: {
    detail: InboundReceiptDetail;
    /** Downloaded image document, or null (PDF / text body). */
    documentUri: string | null;
    onSaved: (expenseId: string) => void;
  };
}

/**
 * The receipt-scan body, extracted verbatim from `app/expense/receipt.tsx` so
 * something other than a route can host it — nothing under `src/` may import
 * from `app/` (`@/*` maps to `./src/*` only), so a desktop dialog had nothing
 * to render. Same move, and the same `router.back()` -> `onDone()` shape, as
 * `VoiceExpenseView`/`ExpenseCreateForm`/`IncomeCreateForm`.
 *
 * **The header is NOT here, and that is the trap this file exists to name.**
 * Unlike every other screen in this family, `expense/receipt`'s `Stack.Screen`
 * in `app/_layout.tsx` sets `headerShown: false` — the screen draws its own
 * header row inside the route file instead: a close button, the
 * `receipt.title` heading, and an `AiUsageBadge`. That badge is the only place
 * this AI-cost-bearing flow tells the user how much quota is left. A host that
 * is not the route MUST supply all three itself; an implementer who checks
 * `_layout.tsx` alone will find a `title` that is never rendered and no badge
 * at all. The route keeps drawing its own, unchanged.
 */
export function ReceiptExpenseView({ onDone, onEdit, onDirtyChange, onOpenExpense, shareMode, paused, inbound, initialFile, queuedId }: ReceiptExpenseViewProps) {
  useEffect(() => {
    trackAction('expense_receipt', 'started');
  }, []);
  /**
   * `started` is emitted once per MOUNT, and this screen is a batch-scan session
   * BY DESIGN — the success alert offers "Scan another" without navigating away
   * (see `useReceiptScanSession`). A ten-receipt session therefore reported 1
   * started against 10 completed, which put per-flow completion over 100% and
   * pinned `abandoned` (derived as started - completed - failed) at 0, killing
   * the one signal this feature exists to produce. So `completed` is once per
   * mount too: the session reads as one completed VISIT rather than ten saves.
   * That is the intended trade — this measures abandonment, not volume, and
   * `screens`/`lastScreens` already carry visit intensity. `sessionCount` (the
   * user-facing pill) is unaffected and still counts every save.
   * `failed` below is deliberately NOT deduplicated: repeated scan failures in
   * one visit are a genuine error-rate signal.
   */
  const completedRef = useRef(false);

  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const [showConfirm, setShowConfirm] = useState(false);
  /** ABA-1126: the result of the user's first saved receipt, drawn in place of the confirm card. */
  const [firstReceipt, setFirstReceipt] = useState<{ result: FirstReceiptData; actions: FirstReceiptActions } | null>(null);
  const [saveImage, setSaveImage] = useState(true);
  const [userPrompt, setUserPrompt] = useState('');
  const [merchant, setMerchant] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod | null>(null);
  const [payCard, setPayCard] = useState('');
  /** Long receipt: the user is collecting several photos of one receipt. */
  const [partsMode, setPartsMode] = useState(false);
  /** "Merge with the bank's record" on the confirm card — reset per scan. */
  const [mergeWithBank, setMergeWithBank] = useState(false);
  /** Odometer typed on the fuel card — reset per scan. */
  const [fuelOdometer, setFuelOdometer] = useState('');
  const { vehicles, accountId: fuelAccountId } = useVehicles();
  const getDistinctMerchants = useExpenseStore((s) => s.getDistinctMerchants);
  const { getExpenseCategories } = useCategoryStore();

  /** Set when the user declines the ABA-603 duplicate prompt, so a `null` scan
   *  result can be told apart from a failed scan (which sets `error` instead). */
  const declinedRef = useRef(false);

  const discardShareQueue = () => {
    useShareIntakeStore.getState().discardAll().forEach((f) => void deleteSharedFile(f.uri));
  };

  const openExpense = (expenseId: string) => {
    if (onOpenExpense) onOpenExpense(expenseId);
    else router.push(`/expense/${expenseId}`);
  };

  /**
   * Stage 1 of the duplicate warning (ABA-603): the same file was already
   * scanned and saved. Asked BEFORE the file is uploaded, so declining costs
   * no AI request. Every button settles the promise; a dismissal without one
   * (web scrim, Android back) reads as "don't scan".
   */
  const confirmDuplicateScan = (match: ReceiptDuplicateMatch) =>
    new Promise<boolean>((resolve) => {
      showAlert(
        t('receipt.duplicateExactTitle'),
        t('receipt.duplicateExactBody', { what: describeDuplicateMatch(match, getIntlLocale()) }),
        [
          {
            text: t('common.cancel'),
            style: 'cancel',
            onPress: () => {
              declinedRef.current = true;
              resolve(false);
            },
          },
          {
            text: t('receipt.duplicateOpen'),
            onPress: () => {
              resolve(false);
              if (shareMode) {
                // Leaving for the saved expense ends the share run. Replace, not
                // push: the queue is gone, so there is nothing to come back to —
                // and NOT marking it declined keeps advanceQueue (whose onDone
                // would pop the expense just opened) from running.
                discardShareQueue();
                router.replace(`/expense/${match.expenseId}`);
                return;
              }
              if (activeQueuedId && !onOpenExpense) {
                // Nothing to come back to: this screen would show no photo and no buttons.
                router.replace(`/expense/${match.expenseId}`);
                return;
              }
              openExpense(match.expenseId);
            },
          },
          { text: t('receipt.scanAnyway'), onPress: () => resolve(true) },
        ],
        {
          cancelable: true,
          onDismiss: () => {
            declinedRef.current = true;
            resolve(false);
          },
        },
      );
    });

  const {
    isProcessing,
    error,
    errorStatus,
    failedFile,
    imageUri,
    isPdf,
    scannedReceipt,
    pickFromCamera,
    pickFromGallery,
    pickPdfDocument,
    processSharedFile,
    seedFromInbound,
    reset,
    parts,
    isPreparingPart,
    addPart,
    capturePart,
    pickParts,
    removePart,
    scanParts,
    scanStored,
    unreachable,
    retakeParts,
    clearError,
  } = useReceiptScanner({ onDuplicate: confirmDuplicateScan });

  /**
   * Report the unsaved-scan state outward. An effect rather than a call beside
   * each `setShowConfirm`, so every route into and out of the confirm state
   * (scan lands, save, reset, "scan another") is covered by construction. A
   * host that passes nothing gets an `undefined?.()` no-op, so the routed
   * screen is untouched.
   */
  useEffect(() => {
    // On the first-receipt result the scan is already saved: closing loses nothing.
    onDirtyChange?.(showConfirm && !firstReceipt);
  }, [showConfirm, firstReceipt, onDirtyChange]);

  // ── Offline queue ───────────────────────────────────────────────────────
  const [activeQueuedId, setActiveQueuedId] = useState(queuedId);
  const waiting = useWaitingReceipts();
  const queued = activeQueuedId ? waiting.find((i) => i.id === activeQueuedId) : undefined;
  /** Saved in this visit; on web an item stays listed until the server has the expense. */
  const savedQueuedRef = useRef(new Set<string>());
  const nextQueued = waiting.find((i) => i.id !== activeQueuedId && !savedQueuedRef.current.has(i.id));
  // The "receipts waiting" notice stays quiet while one is open, or it could open it twice.
  useEffect(() => {
    if (!activeQueuedId) return;
    useReceiptQueueStore.getState().setReading(true);
    return () => useReceiptQueueStore.getState().setReading(false);
  }, [activeQueuedId]);

  const queuedUrisRef = useRef<string[]>([]);
  /** "Edit" could not copy a photo (never on web), so the queue still owns it. */
  const keepQueuedRef = useRef(false);
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId);

  async function readQueued(id: string) {
    // Only this user's receipts of this account: an id from before an account switch is not read.
    const item = queuedFor(useReceiptQueueStore.getState().items, userId, accountId).find((i) => i.id === id);
    let uris: string[] | null = null;
    try {
      uris = item ? await loadQueueUris(item.files) : null;
    } catch (e) {
      // A read error is not a missing photo: the item stays in the queue.
      console.warn('[receiptQueue] photo not loaded:', e instanceof Error ? e.message : String(e));
      showAlert(t('common.error'), t('receipt.saveFailed'), [{ text: 'OK', onPress: onDone }]);
      return;
    }
    if (!uris) {
      if (item) useReceiptQueueStore.getState().remove(item.id);
      showAlert(t('common.error'), t('receiptQueue.missing'), [{ text: 'OK', onPress: onDone }]);
      return;
    }
    queuedUrisRef.current = uris;
    keepQueuedRef.current = false;
    declinedRef.current = false;
    setSaveImage(true);
    const result = await scanStored(uris);
    if (result === null && declinedRef.current) onDone();
  }

  const queuedScanRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeQueuedId || queuedScanRef.current === activeQueuedId) return;
    queuedScanRef.current = activeQueuedId;
    void readQueued(activeQueuedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQueuedId]);

  /** Keeps the photos of a scan that could not reach the server. */
  async function saveForLater(file: ManualAttachment, after: () => void, otherChoices: AlertButton[]) {
    const result =
      userId && accountId
        ? await useReceiptQueueStore.getState().add({ userId, accountId, uris: file.uris })
        : 'failed';
    if (result !== 'saved') {
      showAlert(
        t('common.error'),
        result === 'full' ? t('receiptQueue.full', { count: MAX_QUEUED_RECEIPTS }) : t('receiptQueue.saveFailed'),
        // The error will not fire again, so the remaining ways out are offered here.
        otherChoices,
      );
      return;
    }
    showAlert(t('receiptQueue.savedTitle'), t('receiptQueue.savedBody'), [{ text: 'OK', onPress: after }]);
  }

  useEffect(() => {
    if (!error) return;
    // `failed` covers only this scan-error branch. A SAVE failure inside
    // `useReceiptSave.handleConfirmExpense`'s own `catch` reports neither
    // `completed` nor `failed`, so it lands in the admin funnel's derived
    // `abandoned` bucket — this flow's abandoned count over-represents true
    // save failures relative to the other flows.
    trackAction('expense_receipt', 'failed');
    // Captured now: every exit below resets the scanner.
    const file = failedFile;
    // Share mode: the copy the manual form will own, taken while the original still exists.
    const keep = () => (file ? keepAttachment(file) : null);
    if (activeQueuedId) {
      // The photo stays in the queue, whatever went wrong.
      showAlert(t('common.error'), unreachable ? t('receiptQueue.stillOffline') : error, [
        { text: 'OK', onPress: onDone },
      ]);
      return;
    }
    const canQueue = unreachable && file?.kind === 'image';
    if (!shareMode && canQueue && file) {
      const otherChoices: AlertButton[] = [
        { text: t('common.cancel'), style: 'cancel', onPress: partsMode ? clearError : reset },
        {
          text: t('shareIntake.enterManually'),
          onPress: () => {
            handleReset();
            openManualForm(file);
          },
        },
      ];
      showAlert(t('receiptQueue.offlineTitle'), t('receiptQueue.offlineBody'), [
        ...otherChoices,
        { text: t('receiptQueue.saveForLater'), onPress: () => void saveForLater(file, handleReset, otherChoices) },
      ]);
      return;
    }
    if (!shareMode) {
      // A failed read of a long receipt keeps its parts, so it can be read again.
      const ok = { text: 'OK', onPress: partsMode ? clearError : reset };
      showAlert(
        t('common.error'),
        error,
        file
          ? [
              ok,
              {
                text: t('shareIntake.enterManually'),
                onPress: () => {
                  handleReset();
                  openManualForm(file);
                },
              },
            ]
          : [ok],
      );
      return;
    }
    if (errorStatus === 403) {
      // AI limit: every remaining file would fail identically — stop the run.
      // The file on screen can still be typed in, so its copy waits for the answer.
      const left = useShareIntakeStore.getState().discardAll();
      left.filter((f) => !file?.uris.includes(f.uri)).forEach((f) => void deleteSharedFile(f.uri));
      useUpgradeStore.getState().show(t('subscription.limitReachedBody'), 'pro');
      showAlert(t('shareIntake.limitStoppedTitle'), t('shareIntake.limitStoppedBody', { count: left.length }), [
        {
          text: 'OK',
          onPress: () => {
            file?.uris.forEach((uri) => void deleteSharedFile(uri));
            onDone();
          },
        },
        ...(file
          ? [
              {
                text: t('shareIntake.enterManually'),
                onPress: () => {
                  const kept = keepAttachment(file);
                  file.uris
                    .filter((uri) => !kept.uris.includes(uri))
                    .forEach((uri) => void deleteSharedFile(uri));
                  onDone();
                  openManualForm(kept);
                },
              },
            ]
          : []),
      ]);
      return;
    }
    const shareChoices: AlertButton[] = [
      { text: t('shareIntake.skip'), onPress: () => advanceQueue() },
      {
        text: t('shareIntake.enterManually'),
        onPress: () => {
          const kept = keep();
          advanceQueue(kept);
          openManualForm(kept);
        },
      },
    ];
    showAlert(t('common.error'), error, [
      ...(canQueue && file
        ? [
            {
              text: t('receiptQueue.saveForLater'),
              onPress: () => void saveForLater(file, () => advanceQueue(), shareChoices),
            },
          ]
        : []),
      ...shareChoices,
    ]);
    // Keyed on `error` alone: the handlers read the live queue from the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  useEffect(() => {
    if (scannedReceipt) {
      setShowConfirm(true);
      setMerchant(resolveExistingMerchant(scannedReceipt.merchant, getDistinctMerchants()));
      // Prefill only what the receipt prints; a blank stays blank.
      setPayMethod(scannedReceipt.paymentMethod ?? null);
      setPayCard(scannedReceipt.paymentMethod === 'card' ? scannedReceipt.paymentCard ?? '' : '');
      setMergeWithBank(defaultMergeWithBank(scannedReceipt.possibleDuplicate));
      setFuelOdometer('');
      useSubscriptionStore.getState().loadUsage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannedReceipt]);

  // Seeded once per item: the confirm card below is then exactly the scan's.
  const inboundId = inbound?.detail.id;
  useEffect(() => {
    if (!inbound) return;
    if (!seedFromInbound(inbound.detail, inbound.documentUri)) {
      showAlert(t('common.error'), t('emailReceipts.noExtraction'), [{ text: 'OK', onPress: onDone }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inboundId]);

  const {
    itemCategories,
    items,
    splitDropped,
    currentSplits,
    proposedNamesInPlay,
    proposedNamesToCreate,
    sheetItems,
    showSplitSheet,
    setShowSplitSheet,
    handleItemCategoryChange,
    itemChildren,
    handleItemChildChange,
    handleItemFieldChange,
    handleAddItem,
    handleRemoveItem,
    resetSplitState,
  } = useReceiptCategorySplit(scannedReceipt);

  // Child costs: which child each line is for, with learned suggestions shown
  // (never applied). No suggestion request for an account without children.
  const kids = useAccountChildren();
  const lineNames = useMemo(
    () => (kids.activeChildren.length > 0 ? items.map(productNameOf) : []),
    [items, kids.activeChildren.length],
  );
  const childSuggestionsByKey = useChildSuggestions(scannedReceipt, lineNames);
  const lineChildren =
    kids.activeChildren.length > 0
      ? {
          children: kids.activeChildren,
          allChildren: kids.children,
          values: itemChildren,
          suggestionFor: (index: number) =>
            items[index] && !itemChildren[index]
              ? suggestionForLine(childSuggestionsByKey, items[index])
              : undefined,
          onChange: handleItemChildChange,
        }
      : undefined;

  const handleReset = () => {
    reset();
    setFirstReceipt(null);
    setPartsMode(false);
    setShowConfirm(false);
    setSaveImage(false);
    setMergeWithBank(false);
    resetSplitState();
  };

  /** "Retake parts": drop the parts and the result, stay in the long-receipt flow. */
  const handleRetakeParts = () => {
    retakeParts();
    setShowConfirm(false);
    setMergeWithBank(false);
    resetSplitState();
  };

  const handleExitParts = () => {
    retakeParts();
    setPartsMode(false);
  };

  /** Adds dropped images in order; returns the object URLs no part holds (safe to revoke). */
  const handleDropUris = async (uris: string[]): Promise<string[]> => {
    const revocable: string[] = [];
    for (const uri of uris) {
      const held = await addPart({ uri });
      if (held !== uri) revocable.push(uri);
    }
    return revocable;
  };

  const { count: sessionCount, recordSaved } = useReceiptScanSession();

  // ── Share-to-capture ────────────────────────────────────────────────────
  const shareQueue = useShareIntakeStore((s) => s.queue);
  const sharePendingNavigation = useShareIntakeStore((s) => s.pendingNavigation);
  const shareDropped = useShareIntakeStore((s) => s.lastDropped);
  const shareHead = shareMode ? current(shareQueue) : null;
  const scannedUriRef = useRef<string | null>(null);

  /** The manual form, carrying the file the scan could not read. */
  function openManualForm(file: ManualAttachment | null) {
    const params = file ? { attachmentId: offerAttachment(file) } : {};
    if (onEdit) onEdit(params);
    else router.push({ pathname: '/expense/new', params });
  }

  /**
   * Finish the queue head (saved, skipped or declined) and move on. `keep` is the
   * file now carried by the manual form: its cache copy must outlive the queue.
   */
  function advanceQueue(keep?: ManualAttachment | null) {
    const finished = useShareIntakeStore.getState().next();
    if (finished && !keep?.uris.includes(finished.uri)) void deleteSharedFile(finished.uri);
    handleReset();
    if (!current(useShareIntakeStore.getState().queue)) onDone();
  }

  // While open, the root hook stays idle (`decideShareNavigation`) and this view
  // consumes warm shares itself — they append, never stack a second route.
  useEffect(() => {
    if (!shareMode) return;
    useShareIntakeStore.getState().setScreenOpen(true);
    return () => useShareIntakeStore.getState().setScreenOpen(false);
  }, [shareMode]);

  useEffect(() => {
    if (shareMode && sharePendingNavigation) useShareIntakeStore.getState().consumeNavigation();
  }, [shareMode, sharePendingNavigation]);

  useEffect(() => {
    if (!shareMode || shareDropped === 0) return;
    showAlert(t('shareIntake.droppedTitle'), t('shareIntake.droppedBody', { count: shareDropped }));
    useShareIntakeStore.getState().clearDropped();
  }, [shareMode, shareDropped, t]);

  function scanShareHead(head: NonNullable<typeof shareHead>) {
    scannedUriRef.current = head.uri;
    declinedRef.current = false;
    void processSharedFile(head.uri, head.mimeType, head.name, head.size).then((r) => {
      if (r === null && declinedRef.current) advanceQueue();
    });
  }

  // Scan the head whenever it changes (first file, or after advancing) — but
  // only while this screen is focused.
  useEffect(() => {
    if (!shareHead || paused || scannedUriRef.current === shareHead.uri) return;
    scanShareHead(shareHead);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareHead?.uri, paused]);

  const initialScanRef = useRef(false);
  useEffect(() => {
    if (!initialFile || initialScanRef.current) return;
    initialScanRef.current = true;
    void processSharedFile(initialFile.uri, initialFile.mimeType, initialFile.name, initialFile.size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** "Scan again" on the confirm card: the head's URI has not changed, so the
   *  effect above would never re-run — re-scan it explicitly. */
  const retryShareHead = () => {
    handleReset();
    const head = current(useShareIntakeStore.getState().queue);
    if (head) scanShareHead(head);
  };

  const scannedFuel = scannedReceipt?.fuel ?? null;
  const fuelVehicle = scannedFuel ? pickFuelVehicle(vehicles, fuelAccountId, scannedFuel) : null;
  const fuelOdometerKm = parseOdometer(fuelOdometer);
  const { handleConfirmExpense, handleEditExpense } = useReceiptSave({
    scannedReceipt,
    fuelLog:
      scannedFuel && fuelVehicle && fuelOdometerKm !== null
        ? { vehicleId: fuelVehicle.id, litres: scannedFuel.litres, odometerKm: fuelOdometerKm }
        : null,
    merchant,
    paymentMethod: payMethod,
    paymentCard: payCard,
    saveImage,
    imageUri,
    isPdf,
    parts,
    items,
    currentSplits,
    itemCategories,
    proposedNamesToCreate,
    itemChildren,
    mergeWithExpenseId:
      mergeWithBank && mergeableSource(scannedReceipt?.possibleDuplicate)
        ? scannedReceipt?.possibleDuplicate?.expenseId
        : undefined,
    // In share mode the only caller of onReset is "Edit" (there is no "Scan
    // another"): the file becomes the manual form's expense, so it leaves the
    // queue — otherwise the user returns to a stuck, already-handled head.
    onReset: activeQueuedId
      ? () => {
          if (!keepQueuedRef.current) useReceiptQueueStore.getState().remove(activeQueuedId);
          handleReset();
          onDone();
        }
      : inbound ? onDone : shareMode ? () => advanceQueue() : handleReset,
    fallbackDate: queued ? new Date(queued.capturedAt) : undefined,
    editAttachment: activeQueuedId
      ? () => {
          const kept = keepAttachment({ kind: 'image', uris: queuedUrisRef.current });
          keepQueuedRef.current = Platform.OS === 'web' || kept.uris.some((uri) => uri.includes('/receipt-queue/'));
          return keepQueuedRef.current ? { ...kept, queuedId: activeQueuedId } : kept;
        }
      : undefined,
    onDone,
    onEdit,
    onFirstReceipt:
      shareMode || inbound || activeQueuedId
        ? undefined
        : (result, actions) => setFirstReceipt({ result, actions }),
    queue: activeQueuedId
      ? {
          hasNext: !!nextQueued,
          onNext: () => {
            handleReset();
            if (nextQueued) setActiveQueuedId(nextQueued.id);
            else onDone();
          },
        }
      : inbound
      ? { hasNext: false, onNext: onDone }
      : shareMode
        ? { hasNext: remaining(shareQueue).length > 1, onNext: () => advanceQueue() }
        : undefined,
    onExpenseCreated: activeQueuedId
      ? (expense) => {
          savedQueuedRef.current.add(activeQueuedId);
          releaseQueued(activeQueuedId, expense.id);
        }
      : inbound ? (expense) => inbound.onSaved(expense.id) : undefined,
    onSaved: () => {
      if (!completedRef.current) {
        completedRef.current = true;
        trackAction('expense_receipt', 'completed');
      }
      const count = recordSaved();
      return { count, isCheckpoint: isReceiptSessionCheckpoint(count) };
    },
  });

  const handleCameraPress = async () => {
    await pickFromCamera(userPrompt.trim() || undefined);
  };

  const handleGalleryPress = async () => {
    await pickFromGallery(userPrompt.trim() || undefined);
  };

  const handlePdfPress = async () => {
    await pickPdfDocument(userPrompt.trim() || undefined);
  };

  return (
    // The key remounts the scroll view, so the result opens at its top, not where "save" was tapped.
    <KeyboardAwareScreen
      key={firstReceipt ? 'first-receipt' : 'scan'}
      style={styles.scrollView}
      contentContainerStyle={styles.content}
    >
      {firstReceipt ? (
        <FirstReceiptResult result={firstReceipt.result} {...firstReceipt.actions} />
      ) : !showConfirm ? (
        <ReceiptCaptureView
          isProcessing={isProcessing}
          imageUri={imageUri}
          isPdf={isPdf}
          userPrompt={userPrompt}
          onUserPromptChange={setUserPrompt}
          onCameraPress={handleCameraPress}
          onGalleryPress={handleGalleryPress}
          onPdfPress={handlePdfPress}
          sessionCount={sessionCount}
          hideCaptureButtons={shareMode || !!inbound || !!activeQueuedId}
          onStartParts={shareMode || inbound || activeQueuedId ? undefined : () => setPartsMode(true)}
          partsCapture={
            partsMode ? (
              <ReceiptPartsCapture
                parts={parts}
                isPreparingPart={isPreparingPart}
                onCameraPress={() => void capturePart()}
                onGalleryPress={() => void pickParts()}
                onDropUris={handleDropUris}
                onRemovePart={removePart}
                onReadReceipt={() => void scanParts(userPrompt.trim() || undefined)}
                onExit={handleExitParts}
              />
            ) : undefined
          }
        />
      ) : (
        <>
          {scannedFuel && fuelVehicle ? (
            <ReceiptFuelCard
              fuel={scannedFuel}
              vehicleName={fuelVehicle.name}
              odometer={fuelOdometer}
              onOdometerChange={setFuelOdometer}
            />
          ) : null}
          <ReceiptConfirmCard
            scannedReceipt={scannedReceipt}
            imageUri={imageUri}
            isPdf={isPdf}
            merchant={merchant}
            onMerchantChange={setMerchant}
            payMethod={payMethod}
            payCard={payCard}
            onPayMethod={setPayMethod}
            onPayCard={setPayCard}
            items={items}
            onEditItem={handleItemFieldChange}
            onAddItem={handleAddItem}
            onRemoveItem={handleRemoveItem}
            lineChildren={lineChildren}
            currentSplits={currentSplits}
            splitDropped={splitDropped}
            sheetItemsLength={sheetItems.length}
            onOpenSplitSheet={() => setShowSplitSheet(true)}
            saveImage={saveImage}
            onToggleSaveImage={() => setSaveImage(!saveImage)}
            onOpenDuplicate={openExpense}
            mergeWithBank={mergeWithBank}
            onToggleMergeWithBank={() => setMergeWithBank((v) => !v)}
            onEdit={handleEditExpense}
            onConfirm={() => {
              // Already saved or deleted elsewhere: confirming again would add a second expense.
              if (activeQueuedId && !useReceiptQueueStore.getState().items.some((i) => i.id === activeQueuedId)) {
                onDone();
                return;
              }
              void handleConfirmExpense();
            }}
            onRetry={
              activeQueuedId
                ? () => {
                    handleReset();
                    void readQueued(activeQueuedId);
                  }
                : inbound ? onDone : shareMode ? retryShareHead : handleReset
            }
            onRetakeParts={partsMode && partsTotalsMismatch(parts.length, scannedReceipt) ? handleRetakeParts : undefined}
          />

          <ItemCategorySheet
            visible={showSplitSheet}
            items={sheetItems}
            categories={getExpenseCategories()}
            proposedNames={proposedNamesInPlay}
            onChange={handleItemCategoryChange}
            onClose={() => setShowSplitSheet(false)}
          />
        </>
      )}
    </KeyboardAwareScreen>
  );
}

const createStyles = (theme: Theme) => ({
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[6],
    alignItems: 'center' as const,
  },
});
