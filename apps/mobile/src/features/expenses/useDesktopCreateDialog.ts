import { useState } from 'react';
import { useExpenseDraftStore } from '@/stores/expenseDraftStore';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';

const RESUME_DRAFT = { resumeDraft: '1' };

/**
 * Which create dialog the desktop transactions screen has open (ABA-500), and
 * whether it was opened to resume the saved expense draft. `handleAddExpense`
 * on `useExpensesScreenData` navigates to `/expense/new` and stays the phone's
 * path; desktop opens `CreateDialog` in place.
 */
export function useDesktopCreateDialog() {
  const [createKind, setCreateKind] = useState<'expense' | 'income' | null>(null);
  const [resumingDraft, setResumingDraft] = useState(false);
  const [prefill, setPrefill] = useState<ExpenseCreatePrefill>();
  const hasDraft = useExpenseDraftStore((s) => !!s.draft);

  return {
    createKind,
    createInitial: resumingDraft ? RESUME_DRAFT : prefill,
    hasDraft,
    openCreate: (kind: 'expense' | 'income') => setCreateKind(kind),
    /** The receipt card's "Edit": the expense form with what the scan read. */
    openPrefilled: (initial: ExpenseCreatePrefill) => {
      setPrefill(initial);
      setCreateKind('expense');
    },
    resumeDraft: () => {
      setResumingDraft(true);
      setCreateKind('expense');
    },
    closeCreate: () => {
      setCreateKind(null);
      setResumingDraft(false);
      setPrefill(undefined);
    },
  };
}
