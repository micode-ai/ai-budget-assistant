import { buildChatSuggestions, type ChatSuggestionInput } from '../chatSuggestions';

const base: ChatSuggestionInput = {
  encryptionTier: 0,
  tier: 'pro',
  overBudgetCount: 0,
  dueDebt: null,
  goalName: null,
  rotationSeed: 0,
};

describe('buildChatSuggestions', () => {
  it('returns nothing for encryption tier 2+', () => {
    expect(buildChatSuggestions({ ...base, encryptionTier: 2, overBudgetCount: 1 })).toEqual([]);
  });
  it('puts data chips first and caps at 4 with unique ids', () => {
    const r = buildChatSuggestions({
      ...base,
      overBudgetCount: 2,
      dueDebt: { contactName: 'Ola', type: 'lent' },
      goalName: 'Trip',
    });
    expect(r.map((c) => c.id).slice(0, 3)).toEqual(['overBudget', 'debtDue', 'goal']);
    expect(r).toHaveLength(4);
    expect(new Set(r.map((c) => c.id)).size).toBe(4);
  });
  it('hides pro chips for free tier', () => {
    const ids = buildChatSuggestions({ ...base, tier: 'free', max: 10 }).map((c) => c.id);
    expect(ids).not.toContain('inflation');
  });
  it('rotates discovery chips by seed', () => {
    const a = buildChatSuggestions({ ...base, rotationSeed: 0 })[0].id;
    const b = buildChatSuggestions({ ...base, rotationSeed: 1 })[0].id;
    expect(a).not.toBe(b);
  });
  it('uses the borrowed wording for borrowed debts', () => {
    const r = buildChatSuggestions({ ...base, dueDebt: { contactName: 'X', type: 'borrowed' } });
    expect(r[0].questionKey).toBe('chat.suggestDebtBorrowedQ');
  });
});
