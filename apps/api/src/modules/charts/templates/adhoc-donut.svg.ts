import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { adhocHeader, unnamedFor } from './adhoc-header';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, truncateLabel } from './theme';

const MAX_LEGEND = 7;

/** One ring segment between two angles (radians, 0 = twelve o'clock, clockwise). */
function ringSegment(
  cx: number,
  cy: number,
  rOut: number,
  rIn: number,
  a0: number,
  a1: number
): string {
  const pt = (r: number, a: number) =>
    `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return (
    `M ${pt(rOut, a0)} A ${rOut} ${rOut} 0 ${large} 1 ${pt(rOut, a1)} ` +
    `L ${pt(rIn, a1)} A ${rIn} ${rIn} 0 ${large} 0 ${pt(rIn, a0)} Z`
  );
}

export function buildAdhocDonutSvg(series: AdhocSeries, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, series.currency, ctx.locale);
  const fx = series.fxApproximate || ctx.fxApproximate;
  const { svg, bodyTop } = adhocHeader(series, ctx);
  const rows = series.rows.slice(0, MAX_LEGEND);
  const unnamed = unnamedFor(series, ctx.lang);

  const rOut = 52 * S;
  const rIn = 33 * S;
  const cx = W / 2;
  const cy = bodyTop + 6 * S + rOut;
  let out = svg;

  // Angles come from the cumulative integer pcts; a full turn is stopped just short so the arc stays defined.
  const full = 2 * Math.PI - 0.0001;
  let acc = 0;
  rows.forEach((r, i) => {
    const a0 = Math.min((acc / 100) * full, full);
    acc += Math.max(0, r.pct);
    const a1 = Math.min((acc / 100) * full, full);
    out += `<path data-slice="${i}" d="${ringSegment(cx, cy, rOut, rIn, a0, a1)}" fill="${COLORS.series[i % COLORS.series.length]}"/>`;
  });
  out += `<text x="${cx}" y="${(cy + 3 * S).toFixed(1)}" text-anchor="middle" font-size="${8 * S}" font-weight="700" fill="${COLORS.headline}">${escapeXml(fmt(series.total))}</text>`;

  // Legend, packed to clear the footer (and the approximation note when it is shown).
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const top = cy + rOut + 20 * S;
  const limit = (fx ? 322 : 332) * S;
  const pitch =
    rows.length > 1 ? Math.max(12 * S, Math.min(18 * S, (limit - top) / (rows.length - 1))) : 0;
  rows.forEach((r, i) => {
    const y = top + i * pitch;
    out +=
      `<g data-legend="${i}">` +
      `<circle cx="${x0 + 4 * S}" cy="${(y - 3.5 * S).toFixed(1)}" r="${4 * S}" fill="${COLORS.series[i % COLORS.series.length]}"/>` +
      `<text x="${x0 + 14 * S}" y="${y.toFixed(1)}" font-size="${10.5 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(r.label, 22, unnamed))}</text>` +
      `<text x="${x0 + w}" y="${y.toFixed(1)}" text-anchor="end" font-size="${10 * S}" fill="${COLORS.secondary}">` +
      `${escapeXml(fmt(r.amount))}  <tspan font-weight="700" fill="${COLORS.chip}">${Math.round(r.pct)}%</tspan></text></g>`;
  });
  return out + footer(ctx.lang, fx) + '</svg>';
}
