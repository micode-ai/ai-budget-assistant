import { useEffect, useMemo, useState } from 'react';
import { useAccountStore } from '@/stores/accountStore';
import { useBudgetStore } from '@/stores/budgetStore';
import { useDebtStore } from '@/stores/debtStore';
import { useGoalStore } from '@/stores/goalStore';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { buildChatSuggestions, type ChatSuggestion } from './chatSuggestions';

const DAY_MS = 86_400_000;
const DEBT_DUE_WINDOW_DAYS = 3;

/**
 * Deterministic starter questions for an empty conversation. Called once from
 * `useChatScreenData` (never inside a platform child). Encryption tier is
 * unknown until the async lookup returns; chips stay hidden until then, so an
 * encrypted account never flashes a chip.
 */
export function useChatSuggestions(): ChatSuggestion[] {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const activeBudgets = useBudgetStore((s) => s.activeBudgets);
  const getBudgetProgress = useBudgetStore((s) => s.getBudgetProgress);
  const lentDebts = useDebtStore((s) => s.lentDebts);
  const borrowedDebts = useDebtStore((s) => s.borrowedDebts);
  const goals = useGoalStore((s) => s.goals);
  const tier = useSubscriptionStore((s) => s.tier);
  const [encryptionTier, setEncryptionTier] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setEncryptionTier(null);
    if (!accountId) return;
    useEncryptionStore
      .getState()
      .getAccountTier(accountId)
      .then((t) => {
        if (!cancelled) setEncryptionTier(t);
      })
      .catch(() => {
        // Unknown tier: stay hidden rather than risk suggesting on an encrypted account.
      });
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  return useMemo(() => {
    if (encryptionTier === null) return [];
    const now = Date.now();
    const overBudgetCount = activeBudgets.filter(
      (b) => getBudgetProgress(b.id)?.isOverBudget === true,
    ).length;
    const due = [...lentDebts, ...borrowedDebts].find(
      (d) =>
        d.status !== 'paid' &&
        d.dueDate != null &&
        new Date(d.dueDate).getTime() - now <= DEBT_DUE_WINDOW_DAYS * DAY_MS,
    );
    const goal = goals.find((g) => g.status === 'active');
    return buildChatSuggestions({
      encryptionTier,
      tier,
      overBudgetCount,
      dueDebt: due ? { contactName: due.contactName, type: due.type } : null,
      goalName: goal?.name ?? null,
      rotationSeed: Math.floor(now / DAY_MS),
    });
  }, [encryptionTier, activeBudgets, getBudgetProgress, lentDebts, borrowedDebts, goals, tier]);
}
