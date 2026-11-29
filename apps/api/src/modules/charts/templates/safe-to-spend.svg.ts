import { chartDaysLeft, chartLabel } from '../chart-labels';
import { ChartContext, SafeToSpendData } from '../chart-types';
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

const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function buildSafeToSpendSvg(data: SafeToSpendData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const y0 = 135 * S;
  const h = 150 * S;
  const gap = 8 * S;
  const bw = (w - gap * 3) / 4;

  const afterObl = Math.max(data.wallet - data.obligations, 0);
  const bars = [
    {
      key: 'wallet',
      label: 'wallet',
      lo: 0,
      hi: nn(data.wallet),
      value: data.wallet,
      fill: COLORS.previous,
    },
    {
      key: 'obligations',
      label: 'obligations',
      lo: afterObl,
      hi: nn(data.wallet),
      value: -data.obligations,
      fill: '#E5486B',
    },
    {
      key: 'income',
      label: 'expectedIncome',
      lo: afterObl,
      hi: afterObl + nn(data.expectedIncome),
      value: data.expectedIncome,
      fill: '#FFB36B',
    },
    {
      key: 'spendable',
      label: 'spendable',
      lo: 0,
      hi: nn(data.spendable),
      value: data.spendable,
      fill: 'url(#gB)',
    },
  ] as const;
  const max = Math.max(1, ...bars.map((b) => b.hi)) * 1.1;

  let out = svgOpen() + header(chartLabel(ctx.lang, 'safeTitle'), fmt(data.perDay));
  out += `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.chip}" font-weight="700">${escapeXml(
    chartDaysLeft(ctx.lang, data.daysLeft)
  )}</text>`;

  bars.forEach((b, i) => {
    const x = x0 + i * (bw + gap);
    const top = y0 + h - (b.hi / max) * h;
    const bh = Math.max(((b.hi - b.lo) / max) * h, b.hi > b.lo ? 1 : 0);
    out +=
      `<rect data-bar="${b.key}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${3 * S}" fill="${b.fill}"/>` +
      `<text x="${(x + bw / 2).toFixed(1)}" y="${(top - 5 * S).toFixed(1)}" text-anchor="middle" font-size="${8.5 * S}" font-weight="700" fill="${COLORS.headline}">${escapeXml(fmt(b.value))}</text>` +
      `<text x="${(x + bw / 2).toFixed(1)}" y="${y0 + h + 13 * S}" text-anchor="middle" font-size="${7 * S}" fill="${COLORS.axis}">${escapeXml(truncateLabel(chartLabel(ctx.lang, b.label), 20))}</text>`;
  });
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
