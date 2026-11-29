import { chartLabel } from '../chart-labels';
import { ByCategoryData, ChartContext } from '../chart-types';
import {
  COLORS,
  MARGIN,
  S,
  W,
  escapeXml,
  footer,
  formatAmount,
  header,
  svgOpen,
  truncateLabel,
} from './theme';

export function buildByCategorySvg(data: ByCategoryData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const top = 112 * S;
  const pitch = 33 * S;
  const barH = 7 * S;
  const rows = data.rows.slice(0, 7);
  const max = Math.max(1, ...rows.map((r) => r.amount));

  let out = svgOpen() + header(data.title, fmt(data.total));
  rows.forEach((r, i) => {
    const y = top + i * pitch;
    const bw = Math.max(0, Math.min(r.amount, max) / max) * w;
    out +=
      `<text x="${x0}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(r.name, 22, chartLabel(ctx.lang, 'unnamed')))}</text>` +
      `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * S}" fill="${COLORS.secondary}">` +
      `${escapeXml(fmt(r.amount))}  <tspan font-weight="700" fill="${COLORS.chip}">${Math.round(r.pct)}%</tspan></text>` +
      `<rect x="${x0}" y="${(y + 6 * S).toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${COLORS.previous}" fill-opacity=".35"/>` +
      `<rect data-bar="${i}" x="${x0}" y="${(y + 6 * S).toFixed(1)}" width="${bw.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="url(#lB)"/>`;
  });
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
