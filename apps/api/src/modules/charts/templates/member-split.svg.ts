import { chartLabel } from '../chart-labels';
import { ChartContext, MemberSplitData } from '../chart-types';
import { COLORS, MARGIN, S, escapeXml, footer, formatAmount, header, rankedRows, svgOpen } from './theme';

/** The by-category layout over members: a sub line names the chart, then ranked bars + percentages. */
export function buildMemberSplitSvg(data: MemberSplitData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  return (
    svgOpen() +
    header(data.title, fmt(data.total)) +
    `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
      chartLabel(ctx.lang, 'memberTitle')
    )}</text>` +
    rankedRows(data.rows, ctx, chartLabel(ctx.lang, 'unnamedMember'), {
      top: 122 * S,
      pitch: 31.5 * S,
    }) +
    footer(ctx.lang, ctx.fxApproximate) +
    '</svg>'
  );
}
