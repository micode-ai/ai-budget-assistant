export interface WorthItRow {
  amount: number;
  currencyCode: string;
  worthIt: boolean;
  categoryId: string | null;
  categoryName: string | null;
  merchant: string | null;
}

export interface WorthItBucket {
  key: string;
  label: string;
  currencyCode: string;
  ratedSpend: number;
  notWorthSpend: number;
  /** notWorthSpend / ratedSpend, 0..1. */
  regretShare: number;
  ratedCount: number;
}

export interface WorthItSummary {
  byCategory: WorthItBucket[];
  byMerchant: WorthItBucket[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function bucketize(
  rows: WorthItRow[],
  keyOf: (r: WorthItRow) => { key: string; label: string } | null,
): WorthItBucket[] {
  const map = new Map<string, WorthItBucket>();
  for (const r of rows) {
    const k = keyOf(r);
    if (!k) continue;
    // Never sum across currencies: the currency is part of the bucket identity.
    const id = `${k.key}|${r.currencyCode}`;
    let b = map.get(id);
    if (!b) {
      b = { key: k.key, label: k.label, currencyCode: r.currencyCode, ratedSpend: 0, notWorthSpend: 0, regretShare: 0, ratedCount: 0 };
      map.set(id, b);
    }
    b.ratedSpend += r.amount;
    if (!r.worthIt) b.notWorthSpend += r.amount;
    b.ratedCount += 1;
  }
  return [...map.values()]
    .map((b) => ({
      ...b,
      ratedSpend: round2(b.ratedSpend),
      notWorthSpend: round2(b.notWorthSpend),
      regretShare: b.ratedSpend > 0 ? round2(b.notWorthSpend / b.ratedSpend) : 0,
    }))
    .sort((a, b) => b.regretShare - a.regretShare || b.notWorthSpend - a.notWorthSpend);
}

/** Pure aggregation of rated purchases into regret share per category and merchant. */
export function buildWorthItSummary(rows: WorthItRow[]): WorthItSummary {
  return {
    byCategory: bucketize(rows, (r) =>
      r.categoryId ? { key: r.categoryId, label: r.categoryName ?? '' } : null,
    ),
    byMerchant: bucketize(rows, (r) => {
      const m = r.merchant?.trim();
      // Same keying as merchant rules: trimmed, case-insensitive.
      return m ? { key: m.toLowerCase(), label: m } : null;
    }),
  };
}
