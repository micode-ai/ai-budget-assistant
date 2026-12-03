/**
 * Weekday spending pattern: average spend per occurrence of each weekday and
 * each weekday's share of total spending. Pure and store-free; dates only.
 */
export interface WeekdayRow {
  /** Local midnight of the transaction's calendar day. */
  day: Date;
  amount: number;
}

export interface WeekdayStat {
  /** 0 = Sunday … 6 = Saturday (Date#getDay). */
  dayIndex: number;
  total: number;
  occurrences: number;
  average: number;
  share: number;
}

export interface WeekdayPattern {
  /** Monday … Sunday. */
  days: WeekdayStat[];
  total: number;
  peak: WeekdayStat | null;
}

const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];

export function buildWeekdayPattern(rows: WeekdayRow[], start: Date, end: Date, today: Date): WeekdayPattern {
  const totals = new Array<number>(7).fill(0);
  const occ = new Array<number>(7).fill(0);

  const last = end < today ? end : today;
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const stop = new Date(last.getFullYear(), last.getMonth(), last.getDate());
  while (cursor <= stop) {
    occ[cursor.getDay()] += 1;
    cursor.setDate(cursor.getDate() + 1);
  }

  for (const r of rows) {
    if (!(r.amount > 0)) continue;
    totals[r.day.getDay()] += r.amount;
  }
  const total = totals.reduce((a, b) => a + b, 0);

  const days: WeekdayStat[] = MON_FIRST.map((i) => ({
    dayIndex: i,
    total: totals[i],
    occurrences: occ[i],
    average: occ[i] > 0 ? totals[i] / occ[i] : 0,
    share: total > 0 ? totals[i] / total : 0,
  }));

  let peak: WeekdayStat | null = null;
  if (total > 0) {
    for (const d of days) if (!peak || d.average > peak.average) peak = d;
  }
  return { days, total, peak };
}
