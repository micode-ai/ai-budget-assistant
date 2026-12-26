import { useState, useEffect, useMemo, useRef } from 'react';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { useWalletStore } from '@/stores/walletStore';
import { useAccountStore } from '@/stores/accountStore';
import { api } from '@/services/api';
import type { Currency } from '@budget/shared-types';
import {
  buildFrequentTransfers,
  type FrequentTransfer,
} from '@/features/wallet/frequentTransfers';
import { exceedsAvailable, resolveAccountBalance } from '@/features/wallet/transferBalances';
import { useTranslation } from 'react-i18next';
import type { MirrorPair } from '@budget/shared-types';
import type { TransferPrefill } from '@/features/wallet/transferPrefill';
import { fromDateInputValue } from '@/utils/dateInput';
import { findMirrorPair, mirrorPairForSubmit, mirrorPairsFor } from '@/features/contextHints/mirrorTransfer';
import { selectContextHints, useContextHintsSession } from '@/features/contextHints/contextHintsLoader';
import { runMirrorTransfer } from '@/features/contextHints/runMirrorTransfer';

export interface TransferFormOptions {
  /**
   * Called after a successful `addTransfer` — the transfer is already recorded
   * by the time this fires, so it means "we are done here", not "save".
   *
   * Required, and deliberately without a `router.back()` default. This hook
   * used to end `handleSubmit` with `router.back()` itself, which is correct
   * for a pushed route and wrong for a dialog on the dashboard: there, back
   * navigates the DASHBOARD away — or, on a first page load with no history,
   * does nothing at all and leaves a submitted form sitting open. A default
   * would let the next caller inherit that quietly; naming the callback makes
   * every owner decide. Same shape as `SetBalanceView.onDone`.
   */
  onSaved: () => void;
  /**
   * Optional starting values. With `mirrorExpenseId` + `mirrorIncomeId` naming a pair the current
   * hints answer still holds, submitting runs H8's mirror action with the form's values (transfer
   * first, then both entries deleted) instead of `addTransfer`. Absent = the form is unchanged.
   */
  prefill?: TransferPrefill | null;
}

/** The pair a prefill names, looked up once in the current account's hints answer. */
function initialMirrorPair(prefill: TransferPrefill | null | undefined): MirrorPair | null {
  if (!prefill?.mirrorExpenseId || !prefill.mirrorIncomeId) return null;
  const accountId = useAccountStore.getState().currentAccountId;
  const answer = selectContextHints(useContextHintsSession.getState().byAccount, accountId);
  return findMirrorPair(mirrorPairsFor(answer, accountId), prefill.mirrorExpenseId, prefill.mirrorIncomeId);
}

/**
 * Owns all form state, FX-rate lookup, and submit logic for the transfer-creation
 * screen. Pure data/behavior layer — the screen owns only the JSX and theme/style
 * concerns. Mirrors `useExpenseMultiSelect`/`useHomeScreenData`: subscribes to the
 * stores it needs itself so the screen doesn't have to thread props through.
 */
export function useTransferForm({ onSaved, prefill }: TransferFormOptions) {
  const { t } = useTranslation();
  const addTransfer = useWalletStore((s) => s.addTransfer);
  const transfers = useWalletStore((s) => s.transfers);
  const walletSummary = useWalletStore((s) => s.walletSummary);
  const accountSummaries = useWalletStore((s) => s.accountSummaries);
  const loadAccountSummaries = useWalletStore((s) => s.loadAccountSummaries);
  const accounts = useAccountStore((s) => s.accounts);
  const currentAccountId = useAccountStore((s) => s.currentAccountId);

  const [fromAccountId, setFromAccountId] = useState(prefill?.fromAccountId ?? (currentAccountId || ''));
  const [toAccountId, setToAccountId] = useState(prefill?.toAccountId ?? '');
  const [fromCurrency, setFromCurrency] = useState<Currency>(prefill?.currencyCode ?? 'USD');
  const [toCurrency, setToCurrency] = useState<Currency>(prefill?.currencyCode ?? 'USD');
  const [fromAmount, setFromAmount] = useState(prefill?.amount ?? '');
  const [toAmount, setToAmount] = useState(prefill?.amount ?? '');
  const [exchangeRate, setExchangeRate] = useState('1');
  const [notes, setNotes] = useState('');
  const [countAsIncome, setCountAsIncome] = useState(false);
  const [loadingRate, setLoadingRate] = useState(false);
  const [date, setDate] = useState(() =>
    (prefill ? fromDateInputValue(prefill.date, new Date()) : null) ?? new Date(),
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  // H8: the pair this form replaces (fixed at mount; null = a plain transfer).
  const [mirrorPair] = useState<MirrorPair | null>(() => initialMirrorPair(prefill));
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // A frequent-transfer chip (or a route prefill) carries its own currencies. Without
  // these guards the account-change effects below would immediately overwrite them
  // with each account's default currency, silently discarding what was restored.
  const prefillFromRef = useRef(!!prefill);
  const prefillToRef = useRef(!!prefill);

  // Balances of the *other* accounts are server-side only — the local SQLite
  // mirror holds nothing for an account the user has never opened.
  useEffect(() => {
    loadAccountSummaries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Set default currencies from selected accounts
  useEffect(() => {
    if (prefillFromRef.current) {
      prefillFromRef.current = false;
      return;
    }
    const fromAccount = accounts.find((a) => a.id === fromAccountId);
    if (fromAccount) setFromCurrency(fromAccount.currencyCode as Currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromAccountId]);

  useEffect(() => {
    if (prefillToRef.current) {
      prefillToRef.current = false;
      return;
    }
    const toAccount = accounts.find((a) => a.id === toAccountId);
    if (toAccount) setToCurrency(toAccount.currencyCode as Currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toAccountId]);

  const fetchRate = async () => {
    setLoadingRate(true);
    try {
      const data = await api.getExchangeRates(fromCurrency);
      const rate = data.rates[toCurrency];
      if (rate) {
        setExchangeRate(rate.toFixed(4));
        if (fromAmount) {
          setToAmount((parseAmount(fromAmount) * rate).toFixed(2));
        }
      }
    } catch {
      // ignore — rate field stays empty
    } finally {
      setLoadingRate(false);
    }
  };

  // Fetch exchange rate when currencies differ
  useEffect(() => {
    if (fromCurrency === toCurrency) {
      setExchangeRate('1');
      if (fromAmount) setToAmount(fromAmount);
      return;
    }
    fetchRate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromCurrency, toCurrency]);

  const onFromAmountChange = (value: string) => {
    setFromAmount(value);
    if (value && exchangeRate) {
      setToAmount((parseAmount(value) * parseAmount(exchangeRate)).toFixed(2));
    } else {
      setToAmount('');
    }
  };

  const onToAmountChange = (value: string) => {
    setToAmount(value);
    if (value && exchangeRate) {
      setFromAmount((parseAmount(value) / parseAmount(exchangeRate)).toFixed(2));
    } else {
      setFromAmount('');
    }
  };

  const onRateChange = (value: string) => {
    setExchangeRate(value);
    if (fromAmount && value) {
      setToAmount((parseAmount(fromAmount) * parseAmount(value)).toFixed(2));
    }
  };

  const balanceSources = useMemo(
    () => ({ accountSummaries, localSummary: walletSummary, currentAccountId }),
    [accountSummaries, walletSummary, currentAccountId],
  );

  const payableAccounts = useMemo(
    () => accounts.filter((a) => a.myRole !== 'viewer'),
    [accounts],
  );

  const otherAccounts = useMemo(
    () => accounts.filter((a) => a.id !== fromAccountId && !a.archivedAt),
    [accounts, fromAccountId],
  );

  // H8 "edit before saving": no frequent-transfer chips — one tap would swap the accounts and turn
  // the form into a plain transfer under the user's thumb. Changing an account by hand still can.
  const frequentTransfers = useMemo(
    (): FrequentTransfer[] =>
      mirrorPair
        ? []
        : buildFrequentTransfers(transfers, {
            eligibleAccountIds: accounts.map((a) => a.id),
            readOnlyAccountIds: accounts.filter((a) => a.myRole === 'viewer').map((a) => a.id),
          }),
    [transfers, accounts, mirrorPair],
  );

  // H8: the pair submitting replaces — only while the form still moves the pair's money from the
  // expense's account to the income's in the pair's currency. Changed accounts, a swapped direction
  // or another currency → a plain transfer that deletes nothing (and the note goes away).
  const activeMirrorPair = mirrorPairForSubmit(mirrorPair, { fromAccountId, toAccountId, fromCurrency });

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '…';

  /** Balance shown under an account chip, in that account's own currency. */
  const chipBalance = (id: string, currencyCode: string) =>
    resolveAccountBalance(balanceSources, id, currencyCode);

  // Keyed to the *selected* transfer currency, not the account's default: the
  // amount is entered in `fromCurrency`, so that is the balance that constrains it.
  const availableFrom = resolveAccountBalance(balanceSources, fromAccountId, fromCurrency);
  const isOverBalance = exceedsAvailable(parseAmount(fromAmount), availableFrom);

  const applyFrequentTransfer = (f: FrequentTransfer) => {
    if (f.fromAccountId !== fromAccountId) prefillFromRef.current = true;
    if (f.toAccountId !== toAccountId) prefillToRef.current = true;
    setFromAccountId(f.fromAccountId);
    setToAccountId(f.toAccountId);
    setFromCurrency(f.fromCurrency);
    setToCurrency(f.toCurrency);
    setExchangeRate(String(f.exchangeRate));
    setFromAmount(String(f.fromAmount));
    setToAmount(String(f.toAmount));
  };

  const applyMaxAmount = () => {
    if (availableFrom !== null && availableFrom > 0) {
      onFromAmountChange(availableFrom.toFixed(2));
    }
  };

  const handleSubmit = () => {
    if (!fromAccountId || !toAccountId) {
      showAlert(t('common.error'), t('transfer.sameAccountError'));
      return;
    }
    if (fromAccountId === toAccountId) {
      showAlert(t('common.error'), t('transfer.sameAccountError'));
      return;
    }

    const from = parseAmount(fromAmount);
    const to = parseAmount(toAmount);
    const rate = parseAmount(exchangeRate);

    if (!from || !to || !rate || from <= 0 || to <= 0 || rate <= 0) {
      showAlert(t('common.error'), t('validation.invalidAmount'));
      return;
    }

    const values = {
      fromAccountId,
      fromCurrency,
      fromAmount: from,
      toAccountId,
      toCurrency,
      toAmount: to,
      exchangeRate: rate,
      date,
      notes: notes || undefined,
      countAsIncome,
    };

    if (activeMirrorPair) {
      // H8: transfer first (awaited), then both entries; a failure stays on the form with its
      // alert, and a recorded transfer (done or partial) leaves it.
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      void runMirrorTransfer(activeMirrorPair, values, t)
        .then((outcome) => {
          if (outcome !== 'failed') onSaved();
        })
        .catch((e) => console.warn('[mirrorTransfer] action failed:', e))
        .finally(() => {
          submittingRef.current = false;
          setSubmitting(false);
        });
      return;
    }

    addTransfer(values);

    onSaved();
  };

  return {
    // account/currency/amount state
    fromAccountId,
    setFromAccountId,
    toAccountId,
    setToAccountId,
    fromCurrency,
    setFromCurrency,
    toCurrency,
    setToCurrency,
    fromAmount,
    onFromAmountChange,
    toAmount,
    onToAmountChange,
    exchangeRate,
    onRateChange,
    loadingRate,
    // notes/income/date
    notes,
    setNotes,
    countAsIncome,
    setCountAsIncome,
    date,
    setDate,
    showDatePicker,
    setShowDatePicker,
    // derived
    payableAccounts,
    otherAccounts,
    frequentTransfers,
    accountName,
    chipBalance,
    availableFrom,
    isOverBalance,
    // H8: submitting replaces the prefilled mirror pair (the form shows a note) — only while the
    // form still stands for it — and is in flight
    replacesMirror: activeMirrorPair !== null,
    submitting,
    // actions
    applyFrequentTransfer,
    applyMaxAmount,
    handleSubmit,
  };
}

export type UseTransferFormReturn = ReturnType<typeof useTransferForm>;
