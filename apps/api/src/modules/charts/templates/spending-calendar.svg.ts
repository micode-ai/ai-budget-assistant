import { chartLabel } from '../chart-labels';
import { ChartContext, SpendingCalendarData } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen, toIntlLocale } from './theme';

const LOW = [0xff, 0xb3, 0x6b];
const HIGH = [0xe5, 0x48, 0x6b];

/** Style B's gradient ends, blended by `t` (0..1). */
function blend(t: number): string {
  const c = LOW.map((lo, i) => Math.round(lo + (HIGH[i] - lo) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Day grid of one month: weeks as rows (Monday first), cell colour by daily spend. A day that has not
 * happened yet is an empty outline (never a zero-spend colour); days outside the month are not drawn.
 */
export function buildSpendingCalendarSvg(data: SpendingCalendarData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const tag = ctx.locale.includes('-') ? ctx.locale : toIntlLocale(ctx.locale);
  const weekday = data.topWeekdayName;
  const headline = weekday.charAt(0).toLocaleUpperCase(tag) + weekday.slice(1);

  const x0 = MARGIN;
  const colW = (W - 2 * MARGIN) / 7;
  const cellW = colW - 3 * S;
  const cellH = 26 * S;
  const pitch = 30 * S;
  const top = 130 * S;
  const max = Math.max(
    1,
    ...data.weeks.flat().map((c) => (c && c.amount !== null ? c.amount : 0))
  );

  let out =
    svgOpen() +
    header(data.title, headline) +
    `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(
      chartLabel(ctx.lang, 'calendarSub', { amount: fmt(data.topDayAmount) })
    )}</text>`;

  data.weekdayLabels.forEach((l, d) => {
    out += `<text x="${(x0 + colW * d + colW / 2 - 1.5 * S).toFixed(1)}" y="${122 * S}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(l)}</text>`;
  });

  data.weeks.slice(0, 6).forEach((week, r) => {
    week.slice(0, 7).forEach((cell, d) => {
      if (!cell) return;
      const x = x0 + colW * d;
      const y = top + pitch * r;
      const geom = `x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="${(4 * S).toFixed(1)}"`;
      const cx = (x + cellW / 2).toFixed(1);
      const ty = (y + cellH / 2 + 3 * S).toFixed(1);
      if (cell.amount === null) {
        out +=
          `<rect data-day="${cell.day}" data-future="1" ${geom} fill="none" stroke="${COLORS.previous}" stroke-width="${0.8 * S}" stroke-opacity=".55"/>` +
          `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.axis}" fill-opacity=".6">${cell.day}</text>`;
        return;
      }
      const t = cell.amount > 0 ? Math.min(1, cell.amount / max) : 0;
      if (cell.amount <= 0) {
        out +=
          `<rect data-day="${cell.day}" data-level="0" ${geom} fill="${COLORS.previous}" fill-opacity=".3"/>` +
          `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * S}" fill="${COLORS.secondary}">${cell.day}</text>`;
        return;
      }
      const opacity = 0.35 + 0.65 * Math.sqrt(t);
      out +=
        `<rect data-day="${cell.day}" data-level="${Number(t.toFixed(2))}" ${geom} fill="${blend(t)}" fill-opacity="${opacity.toFixed(2)}"/>` +
        `<text x="${cx}" y="${ty}" text-anchor="middle" font-size="${8.5 * S}" font-weight="700" fill="${COLORS.headline}">${cell.day}</text>`;
    });
  });

  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
