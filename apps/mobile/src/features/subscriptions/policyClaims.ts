import type { Income, InsuranceClaim } from '@budget/shared-types';
import { transactionDay } from '@/features/analytics/localDayKey';

export function parseClaimAmount(text: string): number | null {
  const n = Number(text.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0.01 ? Math.round(n * 100) / 100 : null;
}

export function claimErrorKey(err: unknown): 'errorIncomeUsed' | 'errorIncomeUnknown' | 'noteEncrypted' | 'errorSave' {
  const msg = String((err as { message?: string })?.message ?? err);
  if (msg.includes('claim_income_used')) return 'errorIncomeUsed';
  if (msg.includes('unknown_income')) return 'errorIncomeUnknown';
  if (msg.includes('claim_note_encrypted')) return 'noteEncrypted';
  return 'errorSave';
}

const INCOME_CHOICES = 8;

/** The server id when the row has one: claims report linked incomes by server id. */
export const incomeKey = (i: Pick<Income, 'id' | 'serverId'>): string => i.serverId || i.id;

/**
 * Incomes that could be this claim's payout: newest first, on or after the claim date, not a loan,
 * not already linked to another claim.
 */
export function payoutCandidates(
  incomes: Income[],
  claims: InsuranceClaim[],
  claimDate: string,
  editingId: string | null,
): Income[] {
  const used = new Set(claims.filter((c) => c.id !== editingId && c.income).map((c) => c.income!.id));
  // Calendar days: a server date-only income is UTC midnight, a day early west of UTC.
  const from = transactionDay(claimDate).getTime();
  return incomes
    .filter((i) => !i.isDebt && !i.isDebtRepayment && !used.has(incomeKey(i)) && transactionDay(i.date).getTime() >= from)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, INCOME_CHOICES);
}
