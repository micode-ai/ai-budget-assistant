import { chartLabel, ChartLabelKey } from '../chart-labels';
import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { ADHOC_ROW_CAP } from '../adhoc/adhoc-chart.types';
import { periodTitle } from '../chart-period.util';
import { COLORS, MARGIN, S, escapeXml, formatAmount, header, svgOpen, truncateLabel } from './theme';

const SUBJECT_KEY = {
  project: 'adhocSubjectProject',
  category: 'adhocSubjectCategory',
  tag: 'adhocSubjectTag',
  merchant: 'adhocSubjectMerchant',
  text: 'adhocSubjectText',
} as const;

/** Measured on a render: the real budget is about 33 uppercase characters. */
const KICKER_MAX_CHARS = 33;

const len = (t: string): number => Array.from(t).length;

/** The subject name in the locale's own quotes, without the kind wording ("«name»", "“name”"). */
function quotedName(lang: string, kind: keyof typeof SUBJECT_KEY, name: string): string {
  const tpl = chartLabel(lang, SUBJECT_KEY[kind], { name: '#NAME#' });
  const m = tpl.match(/([“„«‹"]\s?)#NAME#(\s?[”“»›"])/);
  return m ? `${m[1]}${name}${m[2]}` : name;
}

/**
 * What the chart is, as one uppercase line that must fit the width. Fallbacks, each only when the
 * previous does not fit: kind wording + name + grouping; quoted name + grouping; the name cut to no
 * fewer than 8 characters + grouping; the name alone.
 */
function fitKicker(series: AdhocSeries, lang: string, by: string): string {
  const fits = (t: string): boolean => len(t) <= KICKER_MAX_CHARS;
  const kind = series.subjectKind;
  const raw = series.subjectLabel;
  if (!kind || !raw) {
    const all = chartLabel(lang, series.measure === 'income' ? 'adhocAllIncome' : 'adhocAll');
    const t = `${all} · ${by}`;
    return fits(t) ? t : truncateLabel(all, KICKER_MAX_CHARS);
  }
  const name = truncateLabel(raw, 60);
  const full = `${chartLabel(lang, SUBJECT_KEY[kind], { name })} · ${by}`;
  if (fits(full)) return full;
  const bare = `${quotedName(lang, kind, name)} · ${by}`;
  if (fits(bare)) return bare;
  for (let max = len(name) - 1; max >= 8; max--) {
    const t = `${quotedName(lang, kind, truncateLabel(name, max))} · ${by}`;
    if (fits(t)) return t;
  }
  for (let max = len(name); max >= 1; max--) {
    const t = quotedName(lang, kind, truncateLabel(name, max));
    if (fits(t)) return t;
  }
  return truncateLabel(name, KICKER_MAX_CHARS);
}

export function isTimeGrouping(g: AdhocSeries['appliedGroupBy']): boolean {
  return g === 'day' || g === 'week' || g === 'month';
}

/** The frame shared by the three ad-hoc charts: background, title + total, and one or two sub lines. */
export function adhocHeader(
  series: AdhocSeries,
  ctx: ChartContext
): { svg: string; bodyTop: number } {
  const fmt = (n: number) => formatAmount(n, series.currency, ctx.locale);
  const by = chartLabel(ctx.lang, `adhocBy_${series.appliedGroupBy}` as ChartLabelKey);
  const sub = (y: number, text: string) =>
    `<text x="${MARGIN}" y="${y}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(text)}</text>`;
  const kicker = fitKicker(series, ctx.lang, by);
  const today = new Date().toISOString().slice(0, 10);
  const period = periodTitle(ctx.lang, undefined, series.startDate, series.endDate, today);

  let svg = svgOpen() + header(kicker, fmt(series.total)) + sub(96 * S, period);

  const extra: string[] = [];
  if (series.matchedCount !== null) {
    extra.push(chartLabel(ctx.lang, 'adhocMatched', { n: String(series.matchedCount) }));
  }
  if (series.truncated) {
    // A series cached before `truncatedLimit` existed falls back to the row cap.
    const n = series.truncatedLimit ?? ADHOC_ROW_CAP;
    extra.push(chartLabel(ctx.lang, 'adhocTruncated', { n: String(n) }));
  }
  if (series.noMerchantAmount > 0) {
    extra.push(chartLabel(ctx.lang, 'noMerchant', { amount: fmt(series.noMerchantAmount) }));
  }
  if (series.refundsNotNetted) extra.push(chartLabel(ctx.lang, 'adhocRefundsNotNetted'));
  if (extra.length) svg += sub(108 * S, extra.join(' · '));
  return { svg, bodyTop: (extra.length ? 120 : 108) * S };
}

/** Vertical bars: the time slots, and the seven weekdays. */
export function isVerticalGrouping(g: AdhocSeries['appliedGroupBy']): boolean {
  return isTimeGrouping(g) || g === 'weekday';
}

const UNNAMED_KEY = {
  merchant: 'unnamedMerchant',
  item: 'unnamedItem',
  member: 'unnamedMember',
} as const;

export function unnamedFor(series: AdhocSeries, lang: string): string {
  const g = series.appliedGroupBy;
  return chartLabel(lang, g in UNNAMED_KEY ? UNNAMED_KEY[g as keyof typeof UNNAMED_KEY] : 'unnamed');
}
