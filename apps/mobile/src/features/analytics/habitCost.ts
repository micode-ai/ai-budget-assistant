/**
 * Habit cost: merchants you buy from often, in small amounts, projected to a
 * month and a year "at this pace". Pure and store-free. Contract:
 * docs/contracts/habit-cost-annualizer.md
 */
import { merchantKey } from './merchantGrouping';

export interface HabitRow {
  merchant?: string | null;
  /** Already in the display currency. */
  amount: number;
  /** Local midnight of the transaction's calendar day. */
  day: Date;
}

export interface HabitOptions {
  minCount?: number;
  minWeeks?: number;
  medianFactor?: number;
  windowDays?: number;
}

export interface Habit {
  merchant: string;
  visits: number;
  total: number;
  averageTicket: number;
  medianTicket: number;
  monthly: number;
  yearly: number;
}

const DAY_MS = 86_400_000;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function dayNumber(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

export function buildHabits(rows: HabitRow[], today: Date, opts: HabitOptions = {}): Habit[] {
  const minCount = opts.minCount ?? 12;
  const minWeeks = opts.minWeeks ?? 6;
  const medianFactor = opts.medianFactor ?? 2;
  const windowDays = opts.windowDays ?? 90;

  const todayN = dayNumber(today);
  const firstN = todayN - (windowDays - 1);

  const groups = new Map<string, { amounts: number[]; weeks: Set<number>; spellings: Map<string, number> }>();
  const all: number[] = [];

  for (const r of rows) {
    const raw = r.merchant?.trim();
    if (!raw || !(r.amount > 0)) continue;
    const n = dayNumber(r.day);
    if (n < firstN || n > todayN) continue;
    all.push(r.amount);
    const key = merchantKey(raw);
    const g = groups.get(key) ?? { amounts: [], weeks: new Set<number>(), spellings: new Map<string, number>() };
    g.amounts.push(r.amount);
    g.weeks.add(Math.floor((todayN - n) / 7));
    g.spellings.set(raw, (g.spellings.get(raw) ?? 0) + 1);
    groups.set(key, g);
  }

  const overallMedian = median(all);
  const habits: Habit[] = [];
  for (const g of groups.values()) {
    const visits = g.amounts.length;
    if (visits < minCount || g.weeks.size < minWeeks) continue;
    const medianTicket = median(g.amounts);
    if (medianTicket > medianFactor * overallMedian) continue;
    const total = g.amounts.reduce((a, b) => a + b, 0);
    let label = '';
    let best = 0;
    for (const [s, c] of g.spellings) {
      if (c > best) {
        label = s;
        best = c;
      }
    }
    habits.push({
      merchant: label,
      visits,
      total,
      averageTicket: total / visits,
      medianTicket,
      monthly: (total / windowDays) * 30.4375,
      yearly: (total / windowDays) * 365,
    });
  }
  return habits.sort((a, b) => b.yearly - a.yearly);
}
