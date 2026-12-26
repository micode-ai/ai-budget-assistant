import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '@/services/api';
import { deleteSharedFile } from '@/services/shareIntake';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { useIncomeDocumentMarksStore } from '@/stores/incomeDocumentMarksStore';
import { incomeRefs } from '@/hooks/useIncomeDocumentMarks';
import { encodeDocument } from '@/features/receipt/encodeDocument';
import { EXPENSE_DOCUMENTS_MAX, documentErrorKey } from '@/features/receipt/expenseDocuments';
import { sharedFileKind } from '@/features/share-intake/sharedFileKind';
import type { SharedFile } from '@/features/share-intake/shareIntakeQueue';
import {
  buildAttachTargets, filterAttachTargets, planAttach, type AttachTarget,
} from '@/features/share-intake/attachTargets';
import { showAlert } from '@/utils/alert';

/**
 * State and upload of the attach screen. It owns the shared cache copies: each is deleted once
 * uploaded, the rest when the screen closes. There is no offline queue for documents, so a failed
 * upload keeps the files on screen for another try.
 */
export function useAttachSharedFile(files: SharedFile[]) {
  const { t } = useTranslation();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const viewerId = useAuthStore((s) => s.user?.id);
  const expenses = useExpenseStore((s) => s.expenses);
  const incomes = useIncomeStore((s) => s.incomes);
  const expensesPulled = useExpenseStore((s) => s.lastPullAccountId === accountId);
  const incomesPulled = useIncomeStore((s) => s.lastPullAccountId === accountId);

  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(files);
  // The account whose load has finished; anything else means still loading.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const left = useRef(files);
  const uploading = useRef(false);
  const mounted = useRef(true);
  const discard = () => left.current.forEach((f) => void deleteSharedFile(f.uri));

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Mid-upload the running loop still reads the file; it cleans up when it stops.
      if (!uploading.current) discard();
    };
  }, []);

  // One after the other on native (one SQLite connection), which `hydrateTransactions` owns.
  const load = useCallback(
    (force: boolean) => {
      setLoadedFor(null);
      void hydrateTransactions({ force })
        .catch((e) => console.warn('[useAttachSharedFile] load failed', e))
        .then(() => setLoadedFor(accountId));
    },
    [accountId],
  );
  const reload = useCallback(() => load(true), [load]);

  useEffect(() => {
    load(false);
  }, [load]);

  const all = useMemo(
    () => buildAttachTargets({ expenses, incomes, viewerId, accountId }),
    [expenses, incomes, viewerId, accountId],
  );
  const targets = useMemo(() => filterAttachTargets(all, query), [all, query]);
  const status: 'loading' | 'failed' | 'ready' =
    loadedFor !== accountId ? 'loading' : expensesPulled && incomesPulled ? 'ready' : 'failed';

  const errorMessage = (err: unknown, kind: AttachTarget['kind']): string => {
    const key = documentErrorKey(err);
    const scope = kind === 'income' ? 'incomeDocuments' : 'expenseDocuments';
    if (key === 'limit') return t(`${scope}.error.limit`);
    if (key === 'encrypted') return t(`${scope}.error.encrypted`);
    if (key === 'size' || key === 'type') return t(`expenseDocuments.error.${key}`);
    if (/not found/i.test(String((err as { message?: string })?.message))) return t('attachShared.notSynced');
    return t('attachShared.failed');
  };

  const upload = async (target: AttachTarget) => {
    if (uploading.current) return;
    uploading.current = true;
    setBusy(true);
    const isIncome = target.kind === 'income';
    try {
      const existing = isIncome
        ? await api.listIncomeDocuments(target.id)
        : await api.listExpenseDocuments(target.id);
      const plan = planAttach(left.current.length, existing.length);
      if (plan.attach === 0) {
        showAlert(t('common.error'), t('attachShared.full', { max: EXPENSE_DOCUMENTS_MAX }));
        return;
      }
      let attached = 0;
      let tooBig: unknown = null;
      for (const file of left.current) {
        if (attached >= plan.attach) break;
        if (!mounted.current) return;
        const mimeType = sharedFileKind(file.mimeType, file.name) === 'pdf' ? 'application/pdf' : file.mimeType;
        let doc;
        try {
          doc = await encodeDocument({ ...file, mimeType });
        } catch (e) {
          // A file over the cap can never upload; the ones behind it still can.
          if (documentErrorKey(e) !== 'size') throw e;
          tooBig = e;
          continue;
        }
        if (isIncome) await api.addIncomeDocument(target.id, doc);
        else await api.addExpenseDocument(target.id, doc);
        if (target.income && accountId) {
          useIncomeDocumentMarksStore.getState().setMark(accountId, incomeRefs(target.income), true);
        }
        left.current = left.current.filter((f) => f !== file);
        setPending(left.current);
        void deleteSharedFile(file.uri);
        attached += 1;
      }
      if (!mounted.current) return;
      // Nothing went through: stay here, another share or transaction is the user's call.
      if (attached === 0 && tooBig) throw tooBig;
      if (tooBig) showAlert(t('common.error'), t('expenseDocuments.error.size'));
      else if (plan.skipped > 0) {
        showAlert(
          t('shareIntake.droppedTitle'),
          t('attachShared.skipped', { count: plan.skipped, max: EXPENSE_DOCUMENTS_MAX }),
        );
      }
      // The transaction screen shows the Documents card: the proof is visible at once.
      router.replace({ pathname: isIncome ? '/income/[id]' : '/expense/[id]', params: { id: target.id } });
    } catch (e) {
      console.warn('[useAttachSharedFile] upload failed', e);
      if (mounted.current) showAlert(t('common.error'), errorMessage(e, target.kind));
    } finally {
      uploading.current = false;
      if (mounted.current) setBusy(false);
      else discard();
    }
  };

  const pick = (target: AttachTarget, title: string, details: string) => {
    showAlert(t('attachShared.confirmTitle', { name: title }), details, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('attachShared.attach'), onPress: () => void upload(target) },
    ]);
  };

  return { pending, targets, query, setQuery, status, busy, canEdit, reload, pick };
}
