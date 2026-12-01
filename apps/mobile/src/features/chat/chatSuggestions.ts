export type ChatSuggestionTier = 'free' | 'pro' | 'business';

export interface ChatSuggestion {
  id: string;
  labelKey: string;
  questionKey: string;
  params?: Record<string, string>;
}

export interface ChatSuggestionInput {
  encryptionTier: number;
  tier: ChatSuggestionTier;
  overBudgetCount: number;
  dueDebt: { contactName: string; type: 'lent' | 'borrowed' } | null;
  goalName: string | null;
  rotationSeed: number;
  max?: number;
}

interface Discovery extends ChatSuggestion {
  minTier?: 'pro';
}

const DISCOVERY: Discovery[] = [
  { id: 'deposits', labelKey: 'chat.suggestDeposits', questionKey: 'chat.suggestDepositsQ' },
  { id: 'discounts', labelKey: 'chat.suggestDiscounts', questionKey: 'chat.suggestDiscountsQ' },
  { id: 'afford', labelKey: 'chat.suggestAfford', questionKey: 'chat.suggestAffordQ' },
  { id: 'chart', labelKey: 'chat.suggestChart', questionKey: 'chat.suggestChartQ' },
  { id: 'inflation', labelKey: 'chat.suggestInflation', questionKey: 'chat.suggestInflationQ', minTier: 'pro' },
];

const DEFAULT_MAX = 4;

export function buildChatSuggestions(input: ChatSuggestionInput): ChatSuggestion[] {
  if (input.encryptionTier >= 2) return [];
  const max = input.max ?? DEFAULT_MAX;
  const out: ChatSuggestion[] = [];

  if (input.overBudgetCount > 0) {
    out.push({ id: 'overBudget', labelKey: 'chat.suggestOverBudget', questionKey: 'chat.suggestOverBudgetQ' });
  }
  if (input.dueDebt) {
    const lent = input.dueDebt.type === 'lent';
    out.push({
      id: 'debtDue',
      labelKey: lent ? 'chat.suggestDebtLent' : 'chat.suggestDebtBorrowed',
      questionKey: lent ? 'chat.suggestDebtLentQ' : 'chat.suggestDebtBorrowedQ',
      params: { name: input.dueDebt.contactName },
    });
  }
  if (input.goalName) {
    out.push({
      id: 'goal',
      labelKey: 'chat.suggestGoal',
      questionKey: 'chat.suggestGoalQ',
      params: { name: input.goalName },
    });
  }

  const pool = DISCOVERY.filter((d) => !(d.minTier === 'pro' && input.tier === 'free'));
  const n = pool.length;
  const start = n === 0 ? 0 : ((input.rotationSeed % n) + n) % n;
  for (let i = 0; i < n && out.length < max; i++) {
    const { minTier: _minTier, ...chip } = pool[(start + i) % n];
    out.push(chip);
  }
  return out.slice(0, max);
}
