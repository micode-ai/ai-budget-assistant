import { useCallback, useEffect, useMemo, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { ExpenseDocumentMeta } from '@budget/shared-types';
import { api } from '@/services/api';
import { DocumentsCard, type DocumentsHandle } from '@/components/shared/DocumentsCard';
import { EXPENSE_DOCUMENTS_MAX } from '@/features/receipt/expenseDocuments';

interface Props {
  ref?: Ref<DocumentsHandle>;
  expenseId: string;
  canEdit?: boolean;
  /** E2EE expenses cannot hold documents (the server refuses). */
  encrypted?: boolean;
}

/** Invoice PDFs / warranty photos attached to one expense. */
export function ExpenseDocumentsSection({ ref, expenseId, canEdit = false, encrypted = false }: Props) {
  const { t } = useTranslation();
  const [docs, setDocs] = useState<ExpenseDocumentMeta[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      setDocs(await api.listExpenseDocuments(expenseId));
    } catch (e) {
      console.warn('[ExpenseDocumentsSection] load failed', e);
    } finally {
      setLoaded(true);
    }
  }, [expenseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const source = useMemo(
    () => ({
      add: (doc: { name: string; mimeType: string; dataBase64: string }) => api.addExpenseDocument(expenseId, doc),
      get: (docId: string) => api.getExpenseDocument(expenseId, docId),
      remove: (docId: string) => api.deleteExpenseDocument(expenseId, docId),
    }),
    [expenseId],
  );

  if (!loaded) return null;

  return (
    <DocumentsCard
      ref={ref}
      title={t('expenseDocuments.title')}
      docs={docs}
      onChange={setDocs}
      source={source}
      max={EXPENSE_DOCUMENTS_MAX}
      canEdit={canEdit}
      canAdd={!encrypted}
      limitMessage={t('expenseDocuments.error.limit')}
      encryptedMessage={t('expenseDocuments.error.encrypted')}
    />
  );
}
