import { chartLabel } from '../chart-labels';
import { ChartContext, MonthVsMonthData } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen } from './theme';

const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function buildMonthVsMonthSvg(data: MonthVsMonthData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const y0 = 120 * S;
  const h = 180 * S;
  const cur = data.currentCumulative.map(nn);
  const prev = data.previousCumulative.map(nn);
  const days = Math.max(30, prev.length, cur.length, data.dayOfMonth, 2);
  const max = Math.max(1, ...cur, ...prev) * 1.05;
  const px = (i: number) => x0 + (i / (days - 1)) * w;
  const py = (v: number) => y0 + h - (v / max) * h;
  const pts = (s: number[]) => s.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`);
  const path = (s: number[]) => (s.length ? 'M' + pts(s).join(' L') : '');

  const title = `${data.currentLabel} ${chartLabel(ctx.lang, 'vs')} ${data.previousLabel}`;
  let out = svgOpen() + header(title, fmt(data.currentTotal));
  out += `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
    chartLabel(ctx.lang, 'previousToDay', {
      label: data.previousLabel,
      day: String(data.dayOfMonth),
      amount: fmt(data.previousToSameDay),
    })
  )}</text>`;

  out += '<g filter="url(#glow)">';
  if (cur.length) {
    out += `<path d="${path(cur)} L${px(cur.length - 1).toFixed(1)},${y0 + h} L${x0},${y0 + h} Z" fill="url(#gB)" fill-opacity=".12"/>`;
  }
  out += `<path data-series="previous" d="${path(prev)}" fill="none" stroke="${COLORS.previous}" stroke-width="${1.6 * S}" stroke-dasharray="${3 * S} ${4 * S}" stroke-linecap="round"/>`;
  out += `<path data-series="current" d="${path(cur)}" fill="none" stroke="url(#lB)" stroke-width="${2.8 * S}" stroke-linejoin="round" stroke-linecap="round"/>`;
  out += '</g>';

  if (cur.length) {
    const i = Math.min(Math.max(data.dayOfMonth - 1, 0), cur.length - 1);
    out += `<circle data-end-dot="1" cx="${px(i).toFixed(1)}" cy="${py(cur[i]).toFixed(1)}" r="${4 * S}" fill="#E5486B" stroke="#FFFFFF" stroke-width="${1.5 * S}"/>`;
  }

  for (const d of [1, 10, 20, days]) {
    out += `<text x="${px(d - 1).toFixed(1)}" y="${y0 + h + 12 * S}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}">${d}</text>`;
  }
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
