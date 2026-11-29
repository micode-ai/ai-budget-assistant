import { chartLabel } from '../chart-labels';
import { CategoryTrendsData, ChartContext } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen, truncateLabel } from './theme';

const MINUS = '−';
const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** At most 6 rows: a name + latest amount line, then a 6-point sparkline and the change vs the earlier average. */
export function buildCategoryTrendsSvg(data: CategoryTrendsData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  // The sparkline is inset so the first and last month labels (centred on their points) stay inside the margins.
  const inset = 12 * S;
  const sparkX0 = x0 + inset;
  const sparkW = 156 * S;
  const sparkH = 13 * S;
  const top = 134 * S;
  const pitch = 33 * S;
  const rows = data.rows.slice(0, 6);
  // Labels and points must line up: never draw more of either than the shorter one.
  const n = Math.min(data.monthLabels.length, ...rows.map((r) => r.points.length));
  const stepX = n > 1 ? sparkW / (n - 1) : 0;

  let out =
    svgOpen() +
    header(chartLabel(ctx.lang, 'trendsTitle'), fmt(data.total)) +
    `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
      chartLabel(ctx.lang, 'trendsSub', { month: data.monthLabel })
    )}</text>`;

  data.monthLabels.slice(-n).forEach((l, i) => {
    out += `<text x="${(sparkX0 + i * stepX).toFixed(1)}" y="${116 * S}" text-anchor="middle" font-size="${8 * S}" fill="${COLORS.axis}">${escapeXml(l)}</text>`;
  });

  rows.forEach((r, i) => {
    const y = top + i * pitch;
    const pts = r.points.slice(-n).map(nn);
    // Scaled from the row's own minimum so a trend shows; a near-flat series keeps a floor on the range and stays flat.
    const min = Math.min(...pts);
    const max = Math.max(1, ...pts);
    const range = Math.max(max - min, 0.2 * max, 1);
    const coords = pts.map((v, k) => {
      const px = sparkX0 + k * stepX;
      const py = y + 5 * S + sparkH - ((v - min) / range) * sparkH;
      return [px, py] as const;
    });
    const last = coords[coords.length - 1];
    out +=
      `<text x="${x0}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(r.name, 22, chartLabel(ctx.lang, 'unnamed')))}</text>` +
      `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(fmt(r.latest))}</text>` +
      `<line x1="${sparkX0}" y1="${(y + 5 * S + sparkH).toFixed(1)}" x2="${sparkX0 + sparkW}" y2="${(y + 5 * S + sparkH).toFixed(1)}" stroke="${COLORS.previous}" stroke-opacity=".4" stroke-width="${0.6 * S}"/>` +
      `<polyline data-spark="${i}" points="${coords.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')}" fill="none" stroke="${COLORS.chip}" stroke-width="${1.6 * S}" stroke-linejoin="round" stroke-linecap="round"/>` +
      (last
        ? // The last month is still running: a hollow dot marks it as partial.
          `<circle data-partial="1" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="${2.2 * S}" fill="#0E0F17" stroke="${COLORS.headline}" stroke-width="${1.2 * S}"/>`
        : '');
    if (r.changePct !== null) {
      const c = r.changePct;
      const label = c > 0 ? `+${c}%` : c < 0 ? `${MINUS}${Math.abs(c)}%` : '0%';
      const color = c > 0 ? COLORS.negative : c < 0 ? COLORS.income : COLORS.secondary;
      out += `<text data-change="${i}" x="${x0 + w}" y="${(y + 5 * S + sparkH).toFixed(1)}" text-anchor="end" font-size="${10 * S}" font-weight="700" fill="${color}">${label}</text>`;
    }
  });

  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
