import { paymentFromCapturedText } from '@/features/expenses/paymentMethod';
/**
 * Notification Auto-Capture service.
 * Subscribes to onBankNotification DeviceEventEmitter events (Android only) and
 * turns each matching notification into an expense via the existing offline-first pipeline.
 *
 * Responsibilities:
 *  1. Parse the raw notification text via notificationParser
 *  2. Dedup via externalRef (sha256-based, matches the spec §2a formula)
 *  3. Resolve category via merchantRulesStore → suggestCategoryFromMerchantPL → uncategorized
 *  4. Write expense via expenseStore.addExpense (SQLite first, API fire-and-forget)
 *  5. Emit an in-app toast so the user sees the capture happened
 *
 * OFFLINE-FIRST: follows expenseStore.addExpense — SQLite write is awaited; API call is
 * fire-and-forget with console.warn on failure (never console.error per CLAUDE.md offline rule).
 *
 * NEVER import from apps/api/ — mobile-engineer scope only.
 */
import { Platform } from 'react-native';
import { addBankNotificationListener, type BankNotificationPayload } from '@/services/notificationCapture';
import { parseNotification } from '../notificationParser';
import { useExpenseStore } from '@/stores/expenseStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useMerchantRulesStore } from '@/stores/merchantRulesStore';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { sha256SimpleHex } from './dedup';
import { contentMatchesExisting } from './contentMatch';
import { capturedExpenseDescription } from './description';
import i18n from '@/i18n';
import { captureCurrentLocation } from '@/services/locationCapture';
import { getExpensesForContentMatch, hasExpenseWithExternalRef } from '@/db/expenseRepository';

/** The row's own source label ("Autozapis" / "Auto-captured"), used as the description when no merchant was parsed. */
function sourceLabel(): string {
  return i18n.t('expenseDetail.sourceNotification');
}

/** In-app toast callback — injected by the settings screen / app root to avoid hard dep on UI. */
let _toastHandler: ((message: string, expenseId: string) => void) | null = null;

export function setToastHandler(handler: (message: string, expenseId: string) => void): void {
  _toastHandler = handler;
}

let _unsubscribe: (() => void) | null = null;

// Tracks externalRefs currently being processed to prevent a race where two identical
// notifications arrive before the first addExpense updates the in-memory store.
const _inFlight = new Set<string>();

/**
 * Start listening for bank notification events.
 * Safe to call on all platforms — on iOS/web the subscription is a no-op.
 * Called from app/_layout.tsx after authentication (or from auto-capture settings toggle).
 */
export function subscribeToCapture(): void {
  if (Platform.OS !== 'android') return;
  if (_unsubscribe) return; // already subscribed

  _unsubscribe = addBankNotificationListener(handleBankNotification);
}

/**
 * Stop listening (called on logout or when the user disables the feature).
 */
export function unsubscribeFromCapture(): void {
  _unsubscribe?.();
  _unsubscribe = null;
}

async function handleBankNotification(payload: BankNotificationPayload): Promise<void> {
  try {
    const parsed = parseNotification(
      payload.packageName,
      payload.title,
      payload.text,
      payload.postedAt,
    );
    if (!parsed) return;

    const { amount, merchant, currencyCode, occurredAt, suggestedCategory } = parsed;

    // --- Dedup ---
    const isoDate = occurredAt.toISOString().slice(0, 10); // YYYY-MM-DD
    const dedupKey = `${payload.packageName}|${amount}|${merchant ?? ''}|${isoDate}`;
    const externalRef = `notif:${await sha256SimpleHex(dedupKey)}`;

    // In-flight guard: prevents race where two identical events arrive before the first
    // addExpense updates the in-memory store (TOCTOU). Must be checked before the store
    // lookup and removed in the finally block regardless of success/failure.
    if (_inFlight.has(externalRef)) return;
    _inFlight.add(externalRef);

    try {
      // The store holds only the CURRENT account, so the externalRef check also asks
      // SQLite, which holds every account: Android re-delivers a bank push (an updated
      // notification, the pre-bridge replay), and after an account switch the store
      // missed it and the same charge was booked again in the other account.
      const existingExpenses = useExpenseStore.getState().expenses;
      const alreadyExists =
        existingExpenses.some((e) => e.externalRef === externalRef && !e.isDeleted) ||
        (await hasExpenseWithExternalRef(externalRef));
      if (alreadyExists) return;

      // --- Content-dedup (Tier 1, Case B) ---
      // After the externalRef fast-path check, also reject the stub when a richer
      // expense already covers the same transaction (same amount + currency + date ±1d
      // + payee). This prevents a double-count when the user manually logged the same
      // expense before the bank push arrived — or when the stub fires for a transaction
      // already recorded via OCR / voice / manual. The richer source wins; the stub is
      // silently skipped. A stub that slips through is folded in by the server
      // (`absorbLatePush`), e.g. when the other record was made on another device.
      //
      // ACCEPTED MISS: push "Żabka" vs OCR "ZABKA Z123 WARSZAWA" will NOT match here
      // (exact equality only, no fuzzy). The server then offers a merge.
      const stub = { amount, currencyCode, occurredAt, merchant: merchant ?? null };
      if (contentMatchesExisting(stub, existingExpenses)) {
        console.warn('[NotificationCapture] Content-dedup: skipping stub — existing expense matches');
        return;
      }

      // --- Category resolution ---
      // Priority: merchantRulesStore (user-trained) → suggestCategoryFromMerchantPL → undefined
      let categoryId: string | undefined;
      if (merchant) {
        const merchantRulesStore = useMerchantRulesStore.getState();
        if (!merchantRulesStore.isLoaded) {
          // Best-effort load; skip if not available (offline or first launch)
          try { await merchantRulesStore.loadRules(); } catch { /* ignore */ }
        }
        const ruleCategoryId = merchant ? merchantRulesStore.getRuleForMerchant(merchant) : null;
        // A rule pointing at an archived category is paused.
        if (ruleCategoryId && !useCategoryStore.getState().getCategoryById(ruleCategoryId)?.isArchived) {
          categoryId = ruleCategoryId;
        } else if (suggestedCategory) {
          // Resolve category name to local id
          const catStore = useCategoryStore.getState();
          const cat = catStore.getCategoryByName(suggestedCategory, 'expense');
          categoryId = cat?.id;
        }
      }

      // --- Create expense (offline-first) ---
      const userId = useAuthStore.getState().user?.id ?? '';
      const capturedLocation = await captureCurrentLocation();

      // Look again: the rules load and the GPS fix above take seconds, long enough for
      // a receipt of this very purchase to be saved. SQLite as well, because after a
      // cold start the store may not be filled yet. The store is read LAST, with no
      // await between it and addExpense.
      const accountId = useAccountStore.getState().currentAccountId;
      const stored = accountId
        ? await getExpensesForContentMatch(accountId, currencyCode, occurredAt).catch((e) => {
            console.warn('[NotificationCapture] Content-dedup: SQLite lookup failed:', e);
            return [];
          })
        : [];
      if (contentMatchesExisting(stub, [...stored, ...useExpenseStore.getState().expenses])) {
        console.warn('[NotificationCapture] Content-dedup: skipping stub — saved while it was being prepared');
        return;
      }

      const expense = await useExpenseStore.getState().addExpense({
        userId,
        amount,
        currencyCode: currencyCode as any,
        description: capturedExpenseDescription(merchant, sourceLabel()),
        merchant: merchant ?? undefined,
        ...paymentFromCapturedText(`${payload.title ?? ''} ${payload.text ?? ''}`, merchant),
        date: occurredAt,
        categoryId,
        source: 'notification',
        externalRef,
        isRecurring: false,
        isDebt: false,
        isDebtRepayment: false,
        location: capturedLocation ?? undefined,
      });

      // --- UX feedback: in-app toast ---
      if (_toastHandler) {
        const label = merchant
          ? `${amount.toFixed(2)} ${currencyCode} · ${merchant}`
          : `${amount.toFixed(2)} ${currencyCode}`;
        _toastHandler(label, expense.id);
      }
    } finally {
      _inFlight.delete(externalRef);
    }
  } catch (e) {
    // Log with warn, never error (CLAUDE.md offline-logging rule + no crash reporting)
    console.warn('[NotificationCapture] Failed to process notification:', e);
  }
}
