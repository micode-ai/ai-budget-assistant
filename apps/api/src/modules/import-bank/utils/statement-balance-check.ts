import type { BalanceCheck } from '@budget/shared-types';

export interface StatementBalance {
  currencyCode: string;
  opening: number;
  closing: number;
  /** Fees charged on top of the row amounts (the balance moved by them, the rows did not). */
  fees?: number;
}

interface SignedRow {
  kind: 'expense' | 'income' | 'fx';
  amount: number;
  currencyCode: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Compare the signed net of the parsed rows with the statement's own
 * closing - opening, per currency. Pass the RAW parsed rows (before FX pairing
 * and dedup) so duplicates and own-account transfers still count.
 */
export function computeBalanceChecks(
  rows: SignedRow[],
  balances: StatementBalance[] | undefined,
  ctx: { parseErrors: number; duplicateCount: number },
): BalanceCheck[] {
  if (!balances?.length) return [];
  const out: BalanceCheck[] = [];
  for (const b of balances) {
    const own = rows.filter((r) => r.currencyCode === b.currencyCode && r.kind !== 'fx');
    if (own.length === 0) continue;
    const importedNet = round2(
      own.reduce((acc, r) => acc + (r.kind === 'income' ? r.amount : -r.amount), 0),
    );
    const expectedNet = round2(b.closing - b.opening + (b.fees ?? 0));
    const difference = round2(expectedNet - importedNet);
    const match = Math.abs(difference) <= 0.01;
    const causes: BalanceCheck['causes'] = [];
    if (!match) {
      if (ctx.parseErrors > 0) causes.push('parse_errors');
      if (ctx.duplicateCount > 0) causes.push('duplicates_present');
    }
    out.push({
      status: match ? 'match' : 'mismatch',
      currencyCode: b.currencyCode,
      opening: b.opening,
      closing: b.closing,
      importedNet,
      expectedNet,
      difference: match ? 0 : difference,
      causes,
    });
  }
  return out;
}
