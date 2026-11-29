import { chartLabel, chartNetPeriod } from '../chart-labels';
import { ChartContext, IncomeVsExpenseData } from '../chart-types';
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
  toIntlLocale,
} from './theme';

const MINUS = '−';
const nn = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** `+X` / `−X` (U+2212) / `X` for zero; shared by the image and the caption. */
export function signedAmount(n: number, f: (v: number) => string): string {
  return n > 0 ? `+${f(n)}` : n < 0 ? `${MINUS}${f(Math.abs(n))}` : f(0);
}

export function buildIncomeVsExpenseSvg(data: IncomeVsExpenseData, ctx: ChartContext): string {
  const fmt = (n: number) => formatAmount(n, ctx.currency, ctx.locale);
  const tag = ctx.locale.includes('-') ? ctx.locale : toIntlLocale(ctx.locale);
  const compact = new Intl.NumberFormat(tag, { notation: 'compact', maximumFractionDigits: 1 });
  const signed = signedAmount;

  const months = data.months.slice(-6);
  const n = Math.max(1, months.length);
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const base = 275 * S;
  const h = 150 * S;
  const gw = w / n;
  const barW = Math.min(gw * 0.3, 20 * S);
  const max = Math.max(1, ...months.flatMap((m) => [nn(m.income), nn(m.expense)]));

  let out =
    svgOpen() +
    header(chartLabel(ctx.lang, 'incomeVsExpenseTitle'), signed(data.net, fmt)) +
    `<text x="${MARGIN}" y="${96 * S}" font-size="${10.5 * S}" fill="${data.net < 0 ? COLORS.negative : COLORS.secondary}">${escapeXml(
      chartNetPeriod(ctx.lang, data.net >= 0, months.length)
    )}</text>`;

  out += `<line x1="${x0}" y1="${base}" x2="${x0 + w}" y2="${base}" stroke="${COLORS.previous}" stroke-width="${S * 0.6}"/>`;
  months.forEach((m, i) => {
    const cx = x0 + gw * i + gw / 2;
    const ih = (nn(m.income) / max) * h;
    const eh = (nn(m.expense) / max) * h;
    out +=
      `<rect data-income="${i}" x="${(cx - barW - S).toFixed(1)}" y="${(base - ih).toFixed(1)}" width="${barW.toFixed(1)}" height="${ih.toFixed(1)}" rx="${(S * 2).toFixed(1)}" fill="${COLORS.income}"/>` +
      `<rect data-expense="${i}" x="${(cx + S).toFixed(1)}" y="${(base - eh).toFixed(1)}" width="${barW.toFixed(1)}" height="${eh.toFixed(1)}" rx="${(S * 2).toFixed(1)}" fill="url(#gB)"/>` +
      `<text x="${cx.toFixed(1)}" y="${base + 14 * S}" text-anchor="middle" font-size="${9 * S}" fill="${COLORS.axis}">${escapeXml(m.label)}</text>` +
      `<text data-net="${i}" x="${cx.toFixed(1)}" y="${base + 27 * S}" text-anchor="middle" font-size="${8.5 * S}" font-weight="700" fill="${m.net < 0 ? COLORS.negative : COLORS.headline}">${escapeXml(signed(m.net, (v) => compact.format(v)))}</text>`;
  });

  const ly = base + 44 * S;
  out +=
    `<rect x="${x0}" y="${ly - 7 * S}" width="${8 * S}" height="${8 * S}" rx="${2 * S}" fill="${COLORS.income}"/>` +
    `<text x="${x0 + 12 * S}" y="${ly}" font-size="${9 * S}" fill="${COLORS.secondary}">${escapeXml(chartLabel(ctx.lang, 'incomeWord'))}</text>` +
    `<rect x="${x0 + 80 * S}" y="${ly - 7 * S}" width="${8 * S}" height="${8 * S}" rx="${2 * S}" fill="url(#gB)"/>` +
    `<text x="${x0 + 92 * S}" y="${ly}" font-size="${9 * S}" fill="${COLORS.secondary}">${escapeXml(chartLabel(ctx.lang, 'expenseWord'))}</text>`;
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
