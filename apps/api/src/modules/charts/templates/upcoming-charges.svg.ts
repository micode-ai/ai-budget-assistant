import { chartLabel } from '../chart-labels';
import { ChartContext, UpcomingChargesData } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen, truncateLabel } from './theme';

const MAX_ROWS = 7;

/** A dated timeline: date, name and amount per charge (soonest first, at most 7), then a "+N more" line. */
export function buildUpcomingChargesSvg(data: UpcomingChargesData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const xr = W - MARGIN;
  const top = 128 * S;
  const pitch = 28 * S;
  const rows = data.rows.slice(0, MAX_ROWS);
  // Rows cut off here (the data already counts those it left out) are part of "more" too.
  const more = data.moreCount + (data.rows.length - rows.length);

  let out =
    svgOpen() +
    header(chartLabel(ctx.lang, 'upcomingTitle'), fmt(data.total)) +
    `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
      chartLabel(ctx.lang, 'upcomingSub')
    )}</text>`;

  rows.forEach((r, i) => {
    const y = top + i * pitch;
    out +=
      `<g data-charge="${i}">` +
      `<line x1="${x0 + 2 * S}" y1="${(y - 12 * S).toFixed(1)}" x2="${x0 + 2 * S}" y2="${(y + 14 * S).toFixed(1)}" stroke="${COLORS.previous}" stroke-opacity=".5" stroke-width="${0.6 * S}"/>` +
      `<circle cx="${x0 + 2 * S}" cy="${(y - 3.5 * S).toFixed(1)}" r="${2.4 * S}" fill="${COLORS.chip}"/>` +
      `<text x="${x0 + 10 * S}" y="${y}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(r.dateLabel)}</text>` +
      `<text x="${x0 + 58 * S}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(r.name, 18, chartLabel(ctx.lang, 'unnamedMerchant')))}</text>` +
      `<text x="${xr}" y="${y}" text-anchor="end" font-size="${10.5 * S}" font-weight="700" fill="${COLORS.chip}">${escapeXml(fmt(r.amount))}</text>` +
      `</g>`;
  });
  if (more > 0) {
    out += `<text data-more="1" x="${x0 + 10 * S}" y="${top + rows.length * pitch}" font-size="${10.5 * S}" fill="${COLORS.axis}">${escapeXml(
      chartLabel(ctx.lang, 'moreRows', { n: String(more) })
    )}</text>`;
  }
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
