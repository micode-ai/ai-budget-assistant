import { useState } from 'react';
import { useExpenseDraftStore } from '@/stores/expenseDraftStore';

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
  const hasDraft = useExpenseDraftStore((s) => !!s.draft);

  return {
    createKind,
    createInitial: resumingDraft ? RESUME_DRAFT : undefined,
    hasDraft,
    openCreate: (kind: 'expense' | 'income') => setCreateKind(kind),
    resumeDraft: () => {
      setResumingDraft(true);
      setCreateKind('expense');
    },
    closeCreate: () => {
      setCreateKind(null);
      setResumingDraft(false);
    },
  };
}
