import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { adhocHeader } from './adhoc-header';
import { compactAmount } from './adhoc-bars.svg';
import { tickIndices } from './spending-period.svg';
import { COLORS, MARGIN, S, W, escapeXml, footer } from './theme';

/** A polyline over the elapsed slots; future slots have no point. */
export function buildAdhocLineSvg(series: AdhocSeries, ctx: ChartContext): string {
  const fx = series.fxApproximate || ctx.fxApproximate;
  const { svg, bodyTop } = adhocHeader(series, ctx);
  const rows = series.rows;
  const x0 = MARGIN + 6 * S;
  const w = W - 2 * MARGIN - 12 * S;
  const y0 = bodyTop + 14 * S;
  const h = 150 * S;
  const max = Math.max(1, ...rows.map((r) => r.amount)) * 1.08;
  const xAt = (i: number) => (rows.length > 1 ? x0 + (i * w) / (rows.length - 1) : x0 + w / 2);
  // A negative slot is drawn on the axis, never below it; its label still carries the real value.
  const yAt = (v: number) => y0 + h - Math.max(0, v / max) * h;

  // A local minimum always gets its label below the point (there is room down to the x labels);
  // other points sit on the side away from the line. Nothing leaves the top of the plot.
  const labelY = (i: number): number => {
    const v = rows[i].amount;
    const y = yAt(v);
    const nb = [rows[i - 1], rows[i + 1]].filter(Boolean).map((r) => r.amount);
    const isMin = nb.length > 0 && nb.every((a) => a >= v) && nb.some((a) => a > v);
    const nbAvg = nb.length ? nb.reduce((a, b) => a + b, 0) / nb.length : v;
    if (isMin || (nbAvg > v && y < y0 + h - 16 * S)) return y + 14 * S;
    return Math.max(y - 7 * S, y0 - 4 * S);
  };

  let out = svg;
  out += `<line x1="${MARGIN}" x2="${W - MARGIN}" y1="${y0 + h}" y2="${y0 + h}" stroke="${COLORS.previous}" stroke-width="${S}"/>`;
  const pts = rows.map((r, i) => `${xAt(i).toFixed(1)},${yAt(r.amount).toFixed(1)}`).join(' ');
  // Solid stroke: a gradient on a flat line has a zero-height bounding box and would not render.
  out += `<polyline points="${pts}" fill="none" stroke="${COLORS.chip}" stroke-width="${2.5 * S}" stroke-linejoin="round" stroke-linecap="round"/>`;
  rows.forEach((r, i) => {
    out += `<circle data-point="${i}" cx="${xAt(i).toFixed(1)}" cy="${yAt(r.amount).toFixed(1)}" r="${2.6 * S}" fill="${COLORS.headline}"/>`;
    if (rows.length <= 12) {
      out += `<text data-point-label="${i}" x="${xAt(i).toFixed(1)}" y="${labelY(i).toFixed(1)}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.secondary}">${escapeXml(compactAmount(r.amount, ctx.locale))}</text>`;
    }
  });
  for (const i of tickIndices(rows.length)) {
    out += `<text x="${xAt(i).toFixed(1)}" y="${y0 + h + 30 * S}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(rows[i].label)}</text>`;
  }
  return out + footer(ctx.lang, fx) + '</svg>';
}
