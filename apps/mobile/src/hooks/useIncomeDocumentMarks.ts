import { useEffect } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useIncomeDocumentMarksStore } from '@/stores/incomeDocumentMarksStore';

type IncomeRef = { id: string; serverId?: string | null; clientId?: string | null; userId?: string };

export const incomeRefs = (income: IncomeRef): string[] =>
  [income.id, income.serverId, income.clientId].filter((v): v is string => !!v);

/** True when the row is the viewer's own and has a document in the current account. */
export function useHasIncomeDocument(income: IncomeRef | null): boolean {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const viewerId = useAuthStore((s) => s.user?.id);
  return useIncomeDocumentMarksStore(
    (s) =>
      !!income &&
      income.userId === viewerId &&
      s.accountId === accountId &&
      incomeRefs(income).some((ref) => s.ids.has(ref)),
  );
}

/** One call per list screen; asks again when the account or the number of incomes changes. */
export function useIncomeDocumentMarks(incomeCount: number): void {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const load = useIncomeDocumentMarksStore((s) => s.load);
  useEffect(() => {
    if (!accountId || incomeCount === 0) return;
    void load(accountId);
  }, [accountId, incomeCount, load]);
}
