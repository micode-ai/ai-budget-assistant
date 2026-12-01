import { daysBetween, mondayOf, resolveWindow, todayKey } from '../chart-period.util';
import type {
  AdhocChartSpec,
  AdhocForm,
  AdhocGroupBy,
  AdhocMeasure,
  AdhocPeriod,
  AdhocSubjectKind,
} from './adhoc-chart.types';

const MEASURES: AdhocMeasure[] = ['expense', 'income'];
const SUBJECT_KINDS: AdhocSubjectKind[] = [
  'auto',
  'project',
  'category',
  'tag',
  'merchant',
  'text',
];
const GROUP_BYS: AdhocGroupBy[] = [
  'category',
  'subcategory',
  'merchant',
  'item',
  'weekday',
  'member',
  'day',
  'week',
  'month',
];
const FORMS: AdhocForm[] = ['pie', 'bar', 'line'];
const PERIODS: AdhocPeriod[] = [
  'this_week',
  'this_month',
  'last_month',
  'last_3_months',
  'this_year',
  'all_time',
  'custom',
];
const TIME_GROUPINGS: AdhocGroupBy[] = ['day', 'week', 'month'];
const MAX_SUBJECT_LEN = 80;
/** More time slots than this and the bars get too thin to draw: day coarsens to week, week to month. */
export const MAX_TIME_SLOTS = 60;

type Bucket = 'day' | 'week' | 'month';

/** How many slots `slotsOf` draws for the window in this bucket. */
function slotCount(from: string, to: string, bucket: Bucket): number {
  if (bucket === 'day') return daysBetween(from, to) + 1;
  if (bucket === 'week') return Math.floor(daysBetween(mondayOf(from), to) / 7) + 1;
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
}

const pick = <T extends string>(v: unknown, allowed: T[]): T | undefined =>
  typeof v === 'string' && (allowed as string[]).includes(v) ? (v as T) : undefined;

/**
 * Turns the model's raw tool arguments into a valid spec. An unknown `groupBy` rejects the whole
 * spec (null). Invalid form/groupBy pairs are coerced (name groupings -> pie, time groupings and weekday -> bar).
 */
export function normalizeSpec(raw: Record<string, unknown>): AdhocChartSpec | null {
  const groupByRaw = pick(raw.groupBy, GROUP_BYS);
  if (!groupByRaw) return null;

  const measure = pick(raw.measure, MEASURES) ?? 'expense';
  const subjectKind = pick(raw.subjectKind, SUBJECT_KINDS) ?? 'auto';
  const period = pick(raw.period, PERIODS) ?? 'this_month';

  // Income has no merchant and no receipt line items.
  const groupBy: AdhocGroupBy =
    measure === 'income' && (groupByRaw === 'merchant' || groupByRaw === 'item')
      ? 'category'
      : groupByRaw;

  const requested = pick(raw.form, FORMS);
  let form: AdhocForm;
  if (groupBy === 'weekday') {
    form = 'bar';
  } else if (TIME_GROUPINGS.includes(groupBy)) {
    form = requested === 'bar' || requested === 'line' ? requested : 'bar';
  } else {
    form = requested === 'pie' || requested === 'bar' ? requested : 'pie';
  }

  const subject =
    typeof raw.subject === 'string' ? raw.subject.trim().slice(0, MAX_SUBJECT_LEN).trim() : '';

  const spec: AdhocChartSpec = {
    measure,
    subject: subject || undefined,
    subjectKind,
    groupBy,
    form,
    period,
  };
  if (period === 'custom') {
    if (typeof raw.startDate === 'string') spec.startDate = raw.startDate;
    if (typeof raw.endDate === 'string') spec.endDate = raw.endDate;
  }
  return spec;
}

/**
 * Calendar-day window of the spec in the user's timezone, plus the bucket size for time series. A
 * time grouping with more than MAX_TIME_SLOTS slots comes back coarsened (day → week → month).
 */
export function adhocWindow(
  spec: AdhocChartSpec,
  now: Date,
  timezone: string,
  anchorDay: number | null,
  earliest: string | null
): { from: string; to: string; bucket: Bucket } {
  const today = todayKey(now, timezone);
  let from: string;
  let to: string;

  if (spec.period === 'this_year') {
    const year = today.slice(0, 4);
    from = `${year}-01-01`;
    to = `${year}-12-31`;
  } else if (spec.period === 'all_time' && earliest) {
    from = earliest;
    to = today;
  } else {
    const shared = spec.period === 'all_time' ? 'this_month' : spec.period;
    const w = resolveWindow(
      { type: 'by_category', period: shared, startDate: spec.startDate, endDate: spec.endDate },
      now,
      timezone,
      anchorDay
    );
    from = w.from;
    to = w.to;
  }

  let bucket: Bucket;
  if (TIME_GROUPINGS.includes(spec.groupBy)) {
    // Too many slots → coarsen (day → week → month); month is the coarsest, the template clamps
    // its bar width as a backstop. The caller reports the bucket as `appliedGroupBy`.
    bucket = spec.groupBy as Bucket;
    while (bucket !== 'month' && slotCount(from, to, bucket) > MAX_TIME_SLOTS) {
      bucket = bucket === 'day' ? 'week' : 'month';
    }
  } else {
    const len = daysBetween(from, to) + 1;
    bucket = len > 180 ? 'month' : len > 45 ? 'week' : 'day';
  }
  return { from, to, bucket };
}
