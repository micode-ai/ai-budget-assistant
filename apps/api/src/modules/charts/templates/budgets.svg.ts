import { chartLabel } from '../chart-labels';
import { BudgetsData, ChartContext } from '../chart-types';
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

const DANGER = '#E5486B';
const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 0);

export function buildBudgetsSvg(data: BudgetsData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const top = 112 * S;
  const pitch = 33 * S;
  const barH = 9 * S;
  const rows = data.rows.slice(0, 6);
  // Budgets overlap (an "All" budget plus a category one), so no summed money total: how many are on track.
  const onTrack = rows.filter(
    (r) => (Number.isFinite(r.projected) ? r.projected : r.spent) <= r.limit
  ).length;

  let out = svgOpen() + header(chartLabel(ctx.lang, 'budgetsTitle'), `${onTrack} / ${rows.length}`);
  out += `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(chartLabel(ctx.lang, 'budgetsOnTrack'))}</text>`;
  rows.forEach((r, i) => {
    const y = top + i * pitch;
    const by = y + 6 * S;
    const over = r.spent > r.limit;
    const frac = r.limit > 0 ? clamp01(Math.max(r.spent, 0) / r.limit) : 0;
    const ratio = r.limit > 0 ? clamp01(r.projected / r.limit) : 0;
    const tx = x0 + clamp01(r.elapsedFraction) * w;
    const pxx = x0 + ratio * w;
    out +=
      `<text x="${x0}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(r.name, 22, chartLabel(ctx.lang, 'unnamed')))}</text>` +
      `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${9.5 * S}" fill="${over ? DANGER : COLORS.secondary}">${escapeXml(fmt(r.spent))} / ${escapeXml(fmt(r.limit))}</text>` +
      `<rect data-track="${i}" x="${x0}" y="${by.toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${COLORS.previous}" fill-opacity=".35"/>` +
      `<rect data-fill="${i}" x="${x0}" y="${by.toFixed(1)}" width="${(frac * w).toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="${over ? DANGER : 'url(#lB)'}"/>` +
      `<line data-projection="${i}" x1="${pxx.toFixed(1)}" x2="${pxx.toFixed(1)}" y1="${(by - 2 * S).toFixed(1)}" y2="${(by + barH + 2 * S).toFixed(1)}" stroke="${COLORS.chip}" stroke-width="${1.6 * S}" stroke-dasharray="${2 * S} ${1.5 * S}"/>` +
      `<line data-today="${i}" x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="${(by - 3 * S).toFixed(1)}" y2="${(by + barH + 3 * S).toFixed(1)}" stroke="#FFFFFF" stroke-width="${1.8 * S}" stroke-linecap="round"/>`;
  });
  const ly = top + Math.max(rows.length, 1) * pitch + 4 * S;
  const sw = 14 * S;
  const fx = x0 + 80 * S;
  out +=
    `<line data-legend="today" x1="${x0}" x2="${x0 + sw}" y1="${ly - 3 * S}" y2="${ly - 3 * S}" stroke="#FFFFFF" stroke-width="${1.8 * S}" stroke-linecap="round"/>` +
    `<text x="${x0 + sw + 4 * S}" y="${ly}" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(chartLabel(ctx.lang, 'today'))}</text>` +
    `<line data-legend="forecast" x1="${fx}" x2="${fx + sw}" y1="${ly - 3 * S}" y2="${ly - 3 * S}" stroke="${COLORS.chip}" stroke-width="${1.6 * S}" stroke-dasharray="${2 * S} ${1.5 * S}"/>` +
    `<text x="${fx + sw + 4 * S}" y="${ly}" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(chartLabel(ctx.lang, 'forecast'))}</text>`;
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
