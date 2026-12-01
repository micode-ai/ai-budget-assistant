import { chartLabel } from '../chart-labels';
import { ChartContext, SpendingPeriodData } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen } from './theme';

/** Evenly spread 4-5 tick indices (always including first and last). */
export function tickIndices(n: number): number[] {
  if (n <= 5) return Array.from({ length: n }, (_, i) => i);
  const count = n >= 20 ? 5 : 4;
  const set = new Set<number>();
  for (let k = 0; k < count; k++) set.add(Math.round((k * (n - 1)) / (count - 1)));
  return [...set];
}

export function buildSpendingPeriodSvg(data: SpendingPeriodData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const n = data.buckets.length;
  // Slots of the full window: bars keep a normal width early in a period, future slots stay empty.
  const slots = Math.max(data.slotCount || 0, n, 1);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const y0 = 130 * S;
  const h = 170 * S;
  const gap = 2.2 * S;
  const bw = (w - gap * (slots - 1)) / slots;
  const max = Math.max(1, ...data.buckets.map((b) => b.amount), data.average) * 1.08;

  let out = svgOpen() + header(data.title, fmt(data.total));

  if (data.changePct !== null) {
    const pct = Math.round(Math.abs(data.changePct));
    const arrow = data.changePct > 0 ? '▲' : data.changePct < 0 ? '▼' : '';
    out +=
      `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" font-weight="700" fill="${COLORS.chip}">` +
      `${arrow ? arrow + ' ' : ''}${pct}% ${escapeXml(chartLabel(ctx.lang, 'vsPrevious'))}</text>`;
  }

  data.buckets.forEach((b, i) => {
    const bh = Math.max((b.amount / max) * h, b.amount > 0 ? 1 : 0);
    const x = x0 + i * (bw + gap);
    const fill = b.isToday ? '#FFFFFF' : 'url(#gB)';
    out += `<rect data-bar="${i}" x="${x.toFixed(1)}" y="${(y0 + h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${3 * S}" fill="${fill}"/>`;
  });

  const ay = y0 + h - (data.average / max) * h;
  const avgKey = data.bucket === 'week' ? 'avgPerWeek' : 'avgPerDay';
  out +=
    `<line x1="${x0}" x2="${x0 + w}" y1="${ay.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="${COLORS.axis}" stroke-width="${1.2 * S}" stroke-dasharray="${4 * S} ${4 * S}"/>` +
    `<text x="${x0 + w}" y="${(ay - 4 * S).toFixed(1)}" text-anchor="end" font-size="${8.5 * S}" fill="${COLORS.axis}" stroke="#0E0F17" stroke-width="${3 * S}" paint-order="stroke" stroke-linejoin="round">${escapeXml(chartLabel(ctx.lang, avgKey, { amount: fmt(data.average) }))}</text>`;

  for (const i of tickIndices(slots)) {
    const label = data.slotLabels?.[i] ?? data.buckets[i]?.label;
    if (label === undefined) continue;
    const x = x0 + i * (bw + gap) + bw / 2;
    out += `<text x="${x.toFixed(1)}" y="${y0 + h + 12 * S}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(label)}</text>`;
  }

  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
