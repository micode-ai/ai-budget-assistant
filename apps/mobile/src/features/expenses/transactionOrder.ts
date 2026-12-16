/**
 * The transactions list order (ABA-969): newest day first, and inside one day the
 * newest first too. `date` is a calendar day (midnight), so a sort on it alone
 * left same-day rows in whatever order the store held them — oldest created on
 * top. Ties go to the optional `time` ("HH:MM"), then to `createdAt`.
 */

interface OrderedTx {
  date: Date | string;
  time?: string | null;
  createdAt?: Date | string | null;
}

function ms(d: Date | string | null | undefined): number {
  if (d == null) return 0;
  const n = new Date(d).getTime();
  return Number.isFinite(n) ? n : 0;
}

export function compareTransactionsNewestFirst(a: OrderedTx, b: OrderedTx): number {
  const byDay = ms(b.date) - ms(a.date);
  if (byDay !== 0) return byDay;
  const ta = a.time ?? '';
  const tb = b.time ?? '';
  if (ta && tb && ta !== tb) return tb < ta ? -1 : 1;
  return ms(b.createdAt) - ms(a.createdAt);
}
