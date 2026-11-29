import { chartLabel } from '../chart-labels';
import { ChartContext, TopMerchantsData } from '../chart-types';
import { COLORS, MARGIN, S, escapeXml, footer, formatAmount, header, rankedRows, svgOpen } from './theme';

/** The by-category layout; a "no merchant" sub line under the headline pushes the rows down and tightens their pitch. */
export function buildTopMerchantsSvg(data: TopMerchantsData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const foot = data.noMerchantAmount > 0;
  let out = svgOpen() + header(data.title, fmt(data.total));
  if (foot) {
    out += `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
      chartLabel(ctx.lang, 'noMerchant', { amount: fmt(data.noMerchantAmount) })
    )}</text>`;
  }
  out += rankedRows(
    data.rows,
    ctx,
    chartLabel(ctx.lang, 'unnamedMerchant'),
    foot ? { top: 122 * S, pitch: 31.5 * S } : {}
  );
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
