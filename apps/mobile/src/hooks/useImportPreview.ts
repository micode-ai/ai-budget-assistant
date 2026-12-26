import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ImportRow, ImportTargetAccount } from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import { showAlert } from '@/utils/alert';
import { api } from '@/services/api';
import { PdfPasswordCancelledError, withPdfPassword } from '@/features/pdfPassword/withPdfPassword';
import { useImportStore } from '@/stores/importStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { useWalletStore } from '@/stores/walletStore';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { isTierRequiredError } from '@/services/importErrors';
import { trackAction } from '@/services/telemetry';
import { applyCurrencyOverride } from '@/features/import/applyCurrencyOverride';
import { buildCommitMappingContext } from '@/features/import/buildCommitMappingContext';
import {
  assign,
  currentTarget,
  isRecordedIn,
  reselect,
  rowsElsewhere,
  samePayee,
  seedTargets,
  splitByAccount,
  targetIn,
  type RowTarget,
} from '@/features/import/accountSplit';
import { commitSplitImport } from '@/features/import/commitImport';
import { MIN_REPORT_EXPENSES } from '@/features/import/importReport';
import { exitImportFlow } from '@/features/import/importExit';
import { confirmableIds, statementRange } from '@/features/import/statementCheck';
import { openStatementLeftovers } from '@/features/import/openStatementLeftovers';
import {
  buildTransferPairs,
  effectiveAcceptedRowIdxs,
  seedAcceptedTransfers,
  setTransferAccepted,
  summarizeImportSelection,
} from '@/features/import/transferPairs';
import {
  deselect,
  ensureSelected,
  rowsToCommit,
  seedSelected,
  toggleSelected,
} from '@/features/import/previewSelection';

/**
 * State and actions of the bank-import preview screen. Every hook is declared
 * unconditionally: `preview` can change on a re-render of the same mounted
 * screen (needs_picker -> parsed after a bank pick), so the view's early
 * returns must come after this hook, never before.
 */
export function useImportPreview() {
  const { t } = useTranslation();
  const preview = useImportStore((s) => s.previewData);
  const file = useImportStore((s) => s.fileAsset);
  const setPreview = useImportStore((s) => s.setPreview);
  const setBankId = useImportStore((s) => s.setPickedBankId);
  const [committing, setCommitting] = useState(false);
  const [currencyOverride, setCurrencyOverride] = useState<string | null>(null);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  useEffect(() => {
    trackAction('import_bank', 'started');
  }, []);

  const rows = useMemo<ImportRow[]>(
    () => (preview?.status === 'parsed' ? (preview.rows ?? []) : []),
    [preview],
  );

  // Destination account and category of each row (ABA-1039), re-seeded like `selected`.
  const accounts = useMemo<ImportTargetAccount[]>(
    () => (preview?.status === 'parsed' ? (preview.accounts ?? []) : []),
    [preview],
  );
  const seededTargets = useMemo(() => seedTargets(rows, accounts), [rows, accounts]);
  const [targets, setTargets] = useState(seededTargets);
  // One id for the whole statement, kept across a retry so that undo still takes every part.
  const groupId = useRef(generateUUID());
  useEffect(() => {
    setTargets(seededTargets);
    groupId.current = generateUUID();
  }, [seededTargets]);

  const [selected, setSelected] = useState<Set<number>>(() => seedSelected(rows, seededTargets));
  // Re-seed whenever a NEW preview's rows arrive (incl. the in-place
  // needs_picker -> parsed transition). `rows` is keyed only on `preview`, so
  // toggling a checkbox or the currency never clobbers a manual selection.
  useEffect(() => {
    setSelected(seedSelected(rows, seededTargets));
  }, [rows, seededTargets]);

  // Own-account transfer suggestions (ABA-902), re-seeded like `selected`.
  const suggestions = useMemo(
    () => (preview?.status === 'parsed' ? (preview.transferSuggestions ?? []) : []),
    [preview],
  );
  const [acceptedTransfers, setAcceptedTransfers] = useState<Set<number>>(() =>
    seedAcceptedTransfers(suggestions, rows),
  );
  useEffect(() => {
    setAcceptedTransfers(seedAcceptedTransfers(suggestions, rows));
  }, [suggestions, rows]);

  const rowsByIdx = useMemo(() => new Map(rows.map((r) => [r.idx, r])), [rows]);
  const transferRowIdxs = useMemo(
    () => effectiveAcceptedRowIdxs(suggestions, acceptedTransfers, selected),
    [suggestions, acceptedTransfers, selected],
  );
  const selectionSummary = useMemo(
    () => summarizeImportSelection(rows, selected, transferRowIdxs),
    [rows, selected, transferRowIdxs],
  );
  // The commit payload IS `rows`, so the currency correction applies here.
  const effectiveRows = useMemo(
    () => applyCurrencyOverride(rows, currencyOverride),
    [rows, currencyOverride],
  );

  // Tick confirmed entries and imported rows as checked against the bank.
  const [markChecked, setMarkChecked] = useState(true);
  const confirmedIds = useMemo(
    () =>
      confirmableIds(
        rows,
        currencyOverride,
        preview?.status === 'parsed' ? preview.currencyAssumed : undefined,
      ),
    [rows, currencyOverride, preview],
  );

  const shares = useMemo(
    () => splitByAccount(rowsToCommit(effectiveRows, selected), targets, transferRowIdxs, accounts),
    [effectiveRows, selected, targets, transferRowIdxs, accounts],
  );

  const moveRows = (moved: ImportRow[], targetFor: (row: ImportRow) => RowTarget) => {
    const next = assign(targets, moved, targetFor);
    setTargets(next);
    setSelected((prev) => reselect(prev, moved, targets, next));
  };
  const setRowTarget = (row: ImportRow, target: RowTarget, wholePayee: boolean) =>
    moveRows(wholePayee ? samePayee(rows, row, targets) : [row], () => target);
  const keepAllHere = () => {
    const current = currentTarget(accounts);
    if (current) moveRows(rowsElsewhere(rows, targets, current), (r) => targetIn(r, current));
  };

  const toggle = (idx: number) => setSelected((prev) => toggleSelected(prev, idx));
  const deselectRow = (idx: number) => setSelected((prev) => deselect(prev, idx));

  const handleSetTransferAccepted = (rowIdx: number, on: boolean) => {
    setAcceptedTransfers((prev) => setTransferAccepted(prev, rowIdx, on));
    // Accepting a pair on an unticked row brings it back: the server only
    // pairs a row that is in the commit payload.
    if (on) setSelected((prev) => ensureSelected(prev, rowIdx));
  };

  const pickBank = async (bankId: string) => {
    if (!file) return;
    setBankId(bankId);
    if (bankId === 'universal') {
      router.replace('/settings/import/mapper');
      return;
    }
    try {
      const { value } = await withPdfPassword(
        (password) => api.importBankPreview(file, { bankId, password }),
        { password: useImportStore.getState().filePassword, fileName: file.name },
      );
      setPreview(value);
    } catch (err) {
      if (err instanceof PdfPasswordCancelledError) return;
      if (isTierRequiredError(err)) {
        useUpgradeStore.getState().show(t('bankImport.aiPdfPaywall'), err.requiredTier ?? 'pro');
        return;
      }
      showAlert(t('bankImport.error.parseFailed'), err instanceof Error ? err.message : String(err));
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    setCommitting(true);
    let committed = 0;
    try {
      const state = useImportStore.getState();
      const transferPairs = buildTransferPairs(suggestions, acceptedTransfers, selected);
      const payload = {
        ...(transferPairs ? { transferPairs } : {}),
        ...(markChecked ? { markCleared: true, confirmedExpenseIds: confirmedIds } : {}),
        // The parser that actually read the file (not the picked id: the server
        // may have fallen back). A mapper trip below overrides it.
        ...(preview.detectedBankId ? { bankId: preview.detectedBankId } : {}),
        ...buildCommitMappingContext(preview, state.pendingMapping, state.pickedBankId),
      };
      // No accounts from the server (another app's export): one plain commit, as before.
      const split = await commitSplitImport(
        payload,
        accounts.length > 0
          ? shares
          : [{ accountId: '', name: '', rows: rowsToCommit(effectiveRows, selected) }],
        currentTarget(accounts) ?? '',
        groupId.current,
        (done) => {
          committed += done.length;
          setSelected((prev) => done.reduce((acc, r) => deselect(acc, r.idx), prev));
        },
      );
      const result = split.current;

      trackAction('import_bank', 'completed');

      await useExpenseStore.getState().loadExpenses({ force: true });
      await useIncomeStore.getState().loadIncomes({ force: true });
      if ((result.createdTransfers ?? 0) > 0) {
        const wallet = useWalletStore.getState();
        void wallet.loadWallet();
        void wallet.loadAccountSummaries();
      }

      const range = markChecked ? statementRange(rows) : null;
      const checked = result.checkedExpenses ?? 0;
      useImportStore.getState().setStatementCheck(range ? { range, checked } : null);

      // A real statement gets the instant report (ABA-643); a handful of rows keeps the plain alert.
      if (result.batchId && result.createdExpenses >= MIN_REPORT_EXPENSES) {
        router.replace({ pathname: '/settings/import/report', params: { batchId: result.batchId } });
        return;
      }

      const summaryLines = [
        t('bankImport.summary', {
          expenses: split.createdExpenses,
          incomes: split.createdIncomes,
          exchanges: split.createdExchanges,
        }),
        ...split.others.map((o) => `${o.name}: ${o.count}`),
      ];
      if ((result.createdTransfers ?? 0) > 0) {
        summaryLines.push(t('bankImport.transfers.created', { count: result.createdTransfers }));
      }
      if ((result.skippedTransferPairs ?? 0) > 0) {
        summaryLines.push(t('bankImport.transfers.skipped', { count: result.skippedTransferPairs }));
      }
      if (checked > 0) summaryLines.push(t('bankImport.checked.done', { count: checked }));
      showAlert(t('common.done'), summaryLines.join('\n'), [
        ...(range
          ? [{ text: t('bankImport.checked.showUnchecked'), onPress: () => openStatementLeftovers(range) }]
          : []),
        { text: t('common.ok'), onPress: exitImportFlow },
      ]);
    } catch (err) {
      trackAction('import_bank', 'failed');
      const reason = err instanceof Error ? err.message : String(err);
      if (committed > 0) {
        showAlert(
          t('common.error'),
          t('bankImport.accounts.partial', { count: committed, reason, interpolation: { escapeValue: false } }),
        );
      } else {
        showAlert(t('bankImport.error.parseFailed'), reason);
      }
    } finally {
      setCommitting(false);
    }
  };

  return {
    preview,
    committing,
    currencyOverride,
    setCurrencyOverride,
    showCurrencyPicker,
    setShowCurrencyPicker,
    selected,
    accounts,
    targets,
    shares,
    setRowTarget,
    keepAllHere,
    payeeCount: (row: ImportRow) => samePayee(rows, row, targets).length,
    isRecorded: (row: ImportRow) => isRecordedIn(row, targets.get(row.idx)?.accountId),
    effectiveRows,
    suggestions,
    rowsByIdx,
    transferRowIdxs,
    selectionSummary,
    toggle,
    deselectRow,
    handleSetTransferAccepted,
    markChecked,
    setMarkChecked,
    confirmedCount: confirmedIds.length,
    pickBank,
    handleImport,
  };
}
