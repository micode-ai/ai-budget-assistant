/**
 * Merchant detail page statistics — pure, store-free. Contract:
 * `docs/contracts/merchant-detail-stats.md`.
 *
 * Grouping uses `merchantKey`, the Analytics breakdown's key, so a page and
 * the donut slice that opens it always cover the same rows.
 */
import { merchantKey } from '@/features/analytics/merchantGrouping';
import { localDayKey } from '@/features/analytics/localDayKey';

export interface MerchantDetailRow {
  id: string;
  merchant?: string | null;
  amount: number;
  currencyCode: string;
  date: Date | string;
  isDeleted?: boolean;
}

export interface MerchantMonth {
  key: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  total: number;
}

export interface MerchantDetail<T extends MerchantDetailRow = MerchantDetailRow> {
  label: string;
  lifetimeTotal: number;
  yearTotal: number;
  visits: number;
  averageBasket: number;
  firstDate: string | null;
  lastDate: string | null;
  months: MerchantMonth[];
  rows: T[];
}

export function buildMerchantDetail<T extends MerchantDetailRow>(
  expenses: T[],
  merchantName: string,
  convert: (row: T) => number,
  now: Date = new Date(),
): MerchantDetail<T> {
  const wanted = merchantKey(merchantName);
  const year = now.getFullYear();

  const months: MerchantMonth[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    months.push({ key: `${d.getFullYear()}-${String(month).padStart(2, '0')}`, year: d.getFullYear(), month, total: 0 });
  }
  const monthIndex = new Map(months.map((m, i) => [m.key, i]));

  const dated: { row: T; day: string }[] = [];
  const spellings = new Map<string, number>();
  let lifetimeTotal = 0;
  let yearTotal = 0;

  for (const row of expenses) {
    if (row.isDeleted) continue;
    const raw = row.merchant?.trim();
    if (!raw || merchantKey(raw) !== wanted) continue;
    const day = localDayKey(row.date);
    const amount = convert(row);
    lifetimeTotal += amount;
    if (Number(day.slice(0, 4)) === year) yearTotal += amount;
    const idx = monthIndex.get(day.slice(0, 7));
    if (idx !== undefined) months[idx].total += amount;
    spellings.set(raw, (spellings.get(raw) ?? 0) + 1);
    dated.push({ row, day });
  }

  dated.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));

  let label = merchantName.trim();
  let best = 0;
  for (const [spelling, count] of spellings) {
    if (count > best) {
      label = spelling;
      best = count;
    }
  }

  const visits = dated.length;
  return {
    label,
    lifetimeTotal,
    yearTotal,
    visits,
    averageBasket: visits > 0 ? lifetimeTotal / visits : 0,
    firstDate: visits > 0 ? dated[visits - 1].day : null,
    lastDate: visits > 0 ? dated[0].day : null,
    months,
    rows: dated.map((d) => d.row),
  };
}
