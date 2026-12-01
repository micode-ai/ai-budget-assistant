import type { ChartContext } from '../chart-types';
import type { AdhocSeries } from '../adhoc/adhoc-chart.types';
import { buildAdhocBarsSvg } from './adhoc-bars.svg';
import { buildAdhocDonutSvg } from './adhoc-donut.svg';
import { buildAdhocLineSvg } from './adhoc-line.svg';
import { isTimeGrouping, isVerticalGrouping } from './adhoc-header';

/** Draws `appliedForm`. A one-slice donut is meaningless, so it falls back to bars; a line needs time slots. */
export function buildAdhocSvg(series: AdhocSeries, ctx: ChartContext): string {
  const timed = isTimeGrouping(series.appliedGroupBy);
  if (series.appliedForm === 'pie' && !isVerticalGrouping(series.appliedGroupBy) && series.rows.length > 1) {
    return buildAdhocDonutSvg(series, ctx);
  }
  if (series.appliedForm === 'line' && timed) return buildAdhocLineSvg(series, ctx);
  return buildAdhocBarsSvg(series, ctx);
}
