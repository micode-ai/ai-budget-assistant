import { useEffect, useMemo, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExpenseDocumentMeta, Income } from '@budget/shared-types';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { useIncomeDocumentMarksStore } from '@/stores/incomeDocumentMarksStore';
import { incomeRefs } from '@/hooks/useIncomeDocumentMarks';
import { DocumentsCard, type DocumentsHandle } from '@/components/shared/DocumentsCard';
import { EXPENSE_DOCUMENTS_MAX } from '@/features/receipt/expenseDocuments';

interface Props {
  ref?: Ref<DocumentsHandle>;
  income: Income;
  canEdit?: boolean;
}

/**
 * Payslips and invoices attached to one income. Only the member who added the income sees them
 * (the server refuses anyone else), so for another member's row nothing is drawn.
 */
export function IncomeDocumentsSection({ ref, income, canEdit = false }: Props) {
  const { t } = useTranslation();
  const viewerId = useAuthStore((s) => s.user?.id);
  const own = income.userId === viewerId;
  const accountId = useAccountStore((s) => s.currentAccountId);
  const encrypted = useEncryptionStore((s) => s.isUnlocked && !!accountId && !!s.getAccountKey(accountId));
  const setMark = useIncomeDocumentMarksStore((s) => s.setMark);
  // Keyed by income, so one income's files are never drawn under another; null = not loaded.
  const [state, setState] = useState<{ incomeId: string; docs: ExpenseDocumentMeta[] } | null>(null);
  const incomeId = income.id;
  const docs = state?.incomeId === incomeId ? state.docs : null;

  useEffect(() => {
    if (!own) return;
    let cancelled = false;
    api
      .listIncomeDocuments(incomeId)
      .then((loaded) => {
        if (!cancelled) setState({ incomeId, docs: loaded });
      })
      // Offline, or the income has not reached the server yet: draw nothing, not an empty card.
      .catch((e) => console.warn('[IncomeDocumentsSection] load failed', e));
    return () => {
      cancelled = true;
    };
  }, [incomeId, own]);

  const source = useMemo(
    () => ({
      add: (doc: { name: string; mimeType: string; dataBase64: string }) => api.addIncomeDocument(incomeId, doc),
      get: (docId: string) => api.getIncomeDocument(incomeId, docId),
      remove: (docId: string) => api.deleteIncomeDocument(incomeId, docId),
    }),
    [incomeId],
  );

  const count = docs?.length;
  useEffect(() => {
    if (count === undefined || !accountId) return;
    setMark(accountId, incomeRefs(income), count > 0);
    // Only the number of files changes the mark, not the income object's identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, incomeId, accountId, setMark]);

  if (!own || !docs) return null;

  return (
    <DocumentsCard
      ref={ref}
      title={t('expenseDocuments.title')}
      docs={docs}
      onChange={(update) => setState((s) => (s?.incomeId === incomeId ? { incomeId, docs: update(s.docs) } : s))}
      source={source}
      max={EXPENSE_DOCUMENTS_MAX}
      canEdit={canEdit}
      canAdd={!encrypted}
      limitMessage={t('incomeDocuments.error.limit')}
      encryptedMessage={t('incomeDocuments.error.encrypted')}
    />
  );
}
