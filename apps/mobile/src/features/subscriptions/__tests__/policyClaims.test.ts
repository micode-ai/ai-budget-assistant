import type { Income, InsuranceClaim } from '@budget/shared-types';
import { claimErrorKey, parseClaimAmount, payoutCandidates } from '../policyClaims';

const income = (id: string, date: string, extra: Partial<Income> = {}) =>
  ({ id, date: new Date(`${date}T00:00:00`), amount: 1, ...extra }) as Income;

describe('policyClaims', () => {
  it('parses an amount with a comma and refuses nothing', () => {
    expect(parseClaimAmount('1 200,50')).toBe(1200.5);
    expect(parseClaimAmount('')).toBeNull();
    expect(parseClaimAmount('0')).toBeNull();
    expect(parseClaimAmount('abc')).toBeNull();
  });

  it('offers only incomes that could be the payout, newest first', () => {
    const claims = [{ id: 'c1', income: { id: 'taken' } }] as InsuranceClaim[];
    const list = [
      income('before', '2026-04-30'),
      income('same-day', '2026-05-01'),
      income('later', '2026-06-01'),
      income('local', '2026-06-02', { serverId: 'taken' }),
      income('loan', '2026-06-03', { isDebt: true }),
    ];
    expect(payoutCandidates(list, claims, '2026-05-01', null).map((i) => i.id)).toEqual(['later', 'same-day']);
    // The claim being edited keeps its own income.
    expect(payoutCandidates(list, claims, '2026-05-01', 'c1')[0].id).toBe('local');
  });

  it('names the server refusals', () => {
    expect(claimErrorKey(new Error('claim_income_used'))).toBe('errorIncomeUsed');
    expect(claimErrorKey(new Error('boom'))).toBe('errorSave');
  });
});
