/**
 * Month calendar heatmap (spending-calendar-heatmap): the selected period's
 * days as a Monday-first 7-column grid, shaded relative to the MEDIAN spending
 * day so one huge purchase does not wash the rest out. Pure and store-free.
 * Input rows are already filtered (planned / split receivables / debts out)
 * and converted to the display currency by `useDailySpending`.
 */
export interface MonthDayAmount {
  /** `YYYY-MM-DD`, a local calendar day. */
  date: string;
  amount: number;
}

export interface MonthCell {
  key: string;
  day: number;
  amount: number;
  /** 0 = nothing spent; 1..4 = relative to the median spending day. */
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

export interface MonthHeatmap {
  /** Rows of 7 (Mon..Sun); `null` pads days outside the period. */
  weeks: (MonthCell | null)[][];
  median: number;
  activeDays: number;
  noSpendDays: number;
  peak: MonthCell | null;
}

const MS_DAY = 86_400_000;
const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Level of `amount` against the median spending day: ≤½×, ≤1×, ≤2×, above. */
export function levelFor(amount: number, med: number): MonthCell['level'] {
  if (!(amount > 0)) return 0;
  if (med <= 0) return 4;
  const r = amount / med;
  return r <= 0.5 ? 1 : r <= 1 ? 2 : r <= 2 ? 3 : 4;
}

export function buildMonthHeatmap(rows: MonthDayAmount[], start: Date, end: Date, today: Date): MonthHeatmap {
  const byDay = new Map<string, number>();
  for (const r of rows) if (r.amount > 0) byDay.set(r.date, (byDay.get(r.date) ?? 0) + r.amount);

  const first = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const todayKey = keyOf(today);
  const count = Math.round((last.getTime() - first.getTime()) / MS_DAY) + 1;

  const days: MonthCell[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    const key = keyOf(d);
    const future = key > todayKey;
    days.push({ key, day: d.getDate(), amount: future ? 0 : (byDay.get(key) ?? 0), level: 0, future });
  }

  const spent = days.filter((c) => c.amount > 0).map((c) => c.amount);
  const med = median(spent);
  let peak: MonthCell | null = null;
  for (const c of days) {
    c.level = levelFor(c.amount, med);
    if (c.amount > 0 && (!peak || c.amount > peak.amount)) peak = c;
  }

  const lead = count > 0 ? (first.getDay() + 6) % 7 : 0;
  const flat: (MonthCell | null)[] = [...new Array<null>(lead).fill(null), ...days];
  while (flat.length % 7 !== 0) flat.push(null);
  const weeks: (MonthCell | null)[][] = [];
  for (let i = 0; i < flat.length; i += 7) weeks.push(flat.slice(i, i + 7));

  return {
    weeks,
    median: med,
    activeDays: spent.length,
    noSpendDays: days.filter((c) => !c.future && c.amount === 0).length,
    peak,
  };
}
