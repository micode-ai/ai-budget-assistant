import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { adhocHeader, isVerticalGrouping, unnamedFor } from './adhoc-header';
import { tickIndices } from './spending-period.svg';
import { COLORS, MARGIN, S, W, escapeXml, footer, rankedRows, toIntlLocale } from './theme';

/** Narrowest bar drawn: a negative or zero width would be an invalid SVG rect. */
const MIN_BAR_W = 0.5 * S;

/** Short amount for a label above a bar ("1.2K", "-300"), no currency. */
export function compactAmount(n: number, locale: string): string {
  const tag = locale.includes('-') ? locale : toIntlLocale(locale);
  return new Intl.NumberFormat(tag, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Ranked horizontal bars for a name grouping (the by_category shape), or vertical bars over time. */
export function buildAdhocBarsSvg(series: AdhocSeries, ctx: ChartContext): string {
  const fx = series.fxApproximate || ctx.fxApproximate;
  const { svg, bodyTop } = adhocHeader(series, ctx);
  let out = svg;

  if (!isVerticalGrouping(series.appliedGroupBy)) {
    out += rankedRows(
      series.rows.map((r) => ({ name: r.label, amount: r.amount, pct: r.pct })),
      { lang: ctx.lang, currency: series.currency, locale: ctx.locale },
      unnamedFor(series, ctx.lang),
      { top: bodyTop + 10 * S, pitch: 30 * S }
    );
    return out + footer(ctx.lang, fx) + '</svg>';
  }

  const rows = series.rows;
  const n = Math.max(rows.length, 1);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const y0 = bodyTop + 14 * S;
  const h = 165 * S;
  const gap = 2.2 * S;
  // Backstop: the window coarsens past 60 slots, but a very long monthly span could still crowd the axis.
  const bw = Math.max(MIN_BAR_W, (w - gap * (n - 1)) / n);
  // The scale follows the positive amounts; a negative slot (refunds beat spend) is clamped to the axis.
  const max = Math.max(1, ...rows.map((r) => r.amount)) * 1.08;
  const labelled = rows.length <= 12;
  const weekday = series.appliedGroupBy === 'weekday';

  out += `<line x1="${x0}" x2="${x0 + w}" y1="${y0 + h}" y2="${y0 + h}" stroke="${COLORS.previous}" stroke-width="${S}"/>`;
  rows.forEach((r, i) => {
    const bh = Math.max(0, (r.amount / max) * h);
    const x = x0 + i * (bw + gap);
    if (r.future) {
      // A weekday with no elapsed day yet: a dashed outline stub, never a filled bar or a value label.
      const oh = 8 * S;
      out += `<rect data-bar-future="${i}" x="${x.toFixed(1)}" y="${(y0 + h - oh).toFixed(1)}" width="${bw.toFixed(1)}" height="${oh.toFixed(1)}" rx="${Math.min(3 * S, bw / 2)}" fill="none" stroke="${COLORS.axis}" stroke-width="${S}" stroke-dasharray="${3 * S} ${2 * S}"/>`;
      return;
    }
    out += `<rect data-bar="${i}" x="${x.toFixed(1)}" y="${(y0 + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${Math.min(3 * S, bw / 2)}" fill="url(#gB)"/>`;
    if (labelled) {
      out += `<text data-bar-label="${i}" x="${(x + bw / 2).toFixed(1)}" y="${(y0 + h - bh - 4 * S).toFixed(1)}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.secondary}">${escapeXml(compactAmount(r.amount, ctx.locale))}</text>`;
    }
  });
  for (const i of weekday ? rows.map((_, k) => k) : tickIndices(rows.length)) {
    const x = x0 + i * (bw + gap) + bw / 2;
    out += `<text x="${x.toFixed(1)}" y="${y0 + h + 12 * S}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(rows[i].label)}</text>`;
  }
  return out + footer(ctx.lang, fx) + '</svg>';
}
