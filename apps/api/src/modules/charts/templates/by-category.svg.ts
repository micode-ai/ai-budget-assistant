import { chartLabel } from '../chart-labels';
import { ByCategoryData, ChartContext } from '../chart-types';
import { footer, formatAmount, header, rankedRows, svgOpen } from './theme';

export function buildByCategorySvg(data: ByCategoryData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  return (
    svgOpen() +
    header(data.title, fmt(data.total)) +
    rankedRows(data.rows, ctx, chartLabel(ctx.lang, 'unnamed')) +
    footer(ctx.lang, ctx.fxApproximate) +
    '</svg>'
  );
}
