import { chartLabel } from '../chart-labels';
import { ChartContext, GoalsDebtsData } from '../chart-types';
import { COLORS, MARGIN, S, W, escapeXml, footer, formatAmount, header, svgOpen, truncateLabel } from './theme';

const MAX_GOALS = 4;
const MAX_DEBT_ROWS = 3;

/**
 * Two blocks on one image: goals (name, current / target, % bar) and open debts (lent vs borrowed
 * totals, top counterparties). A block with no rows is omitted and the other starts at the top.
 */
export function buildGoalsDebtsSvg(data: GoalsDebtsData, ctx: ChartContext): string {
  // One format on the whole image: whole currency units (goal current / target must fit beside the name).
  const whole = (n: number) =>
    formatAmount(Math.round(n), ctx.currency, ctx.locale).replace(/[.,]00(?=\D*$)/, '');
  const x0 = MARGIN;
  const w = W - 2 * MARGIN;
  const goals = data.goals.slice(0, MAX_GOALS);
  const debts = data.debts;
  const sectionLabel = (text: string, y: number) =>
    `<text x="${x0}" y="${y}" font-size="${9.5 * S}" font-weight="500" letter-spacing="${S}" fill="${COLORS.title}">${escapeXml(text.toUpperCase())}</text>`;

  let out = svgOpen() + header(chartLabel(ctx.lang, 'goalsDebtsTitle'), '');
  let y = 62 * S;

  if (goals.length > 0) {
    out += sectionLabel(chartLabel(ctx.lang, 'goalsBlock'), y);
    y += 22 * S;
    const barH = 7 * S;
    goals.forEach((g, i) => {
      const pct = Math.max(0, Math.min(100, Math.round(Number.isFinite(g.pct) ? g.pct : 0)));
      const fill = (pct / 100) * w;
      out +=
        `<text x="${x0}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(g.name, 16, chartLabel(ctx.lang, 'unnamedMerchant')))}</text>` +
        `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${9.5 * S}" fill="${COLORS.secondary}">${escapeXml(whole(g.current))} / ${escapeXml(whole(g.target))}  <tspan font-weight="700" fill="${COLORS.chip}">${pct}%</tspan></text>` +
        `<rect data-goal-track="${i}" x="${x0}" y="${(y + 6 * S).toFixed(1)}" width="${w}" height="${barH}" rx="${barH / 2}" fill="${COLORS.previous}" fill-opacity=".35"/>` +
        `<rect data-goal="${i}" data-goal-fill="${i}" x="${x0}" y="${(y + 6 * S).toFixed(1)}" width="${fill.toFixed(1)}" height="${barH}" rx="${barH / 2}" fill="url(#lB)"/>`;
      y += 31 * S;
    });
    y += 6 * S;
  }

  if (debts) {
    out += `<g data-debts="1">` + sectionLabel(chartLabel(ctx.lang, 'debtsBlock'), y);
    y += 24 * S;
    const half = w / 2;
    out +=
      `<text x="${x0}" y="${y}" font-size="${9.5 * S}" fill="${COLORS.secondary}">${escapeXml(chartLabel(ctx.lang, 'lentLabel'))}</text>` +
      `<text x="${x0 + half}" y="${y}" font-size="${9.5 * S}" fill="${COLORS.secondary}">${escapeXml(chartLabel(ctx.lang, 'borrowedLabel'))}</text>`;
    y += 18 * S;
    out +=
      `<text x="${x0}" y="${y}" font-size="${17 * S}" font-weight="700" fill="${COLORS.income}">${escapeXml(whole(debts.lentRemaining))}</text>` +
      `<text x="${x0 + half}" y="${y}" font-size="${17 * S}" font-weight="700" fill="${COLORS.negative}">${escapeXml(whole(debts.borrowedRemaining))}</text>`;
    y += 26 * S;
    debts.top.slice(0, MAX_DEBT_ROWS).forEach((d, i) => {
      const color = d.direction === 'lent' ? COLORS.income : COLORS.negative;
      out +=
        `<g data-debt-row="${i}">` +
        `<circle cx="${x0 + 2.4 * S}" cy="${(y - 3.5 * S).toFixed(1)}" r="${2.4 * S}" fill="${color}"/>` +
        `<text x="${x0 + 10 * S}" y="${y}" font-size="${11 * S}" font-weight="500" fill="${COLORS.headline}">${escapeXml(truncateLabel(d.name, 22, chartLabel(ctx.lang, 'unnamedDebt')))}</text>` +
        `<text x="${x0 + w}" y="${y}" text-anchor="end" font-size="${10.5 * S}" fill="${COLORS.secondary}">${escapeXml(whole(d.remaining))}</text>` +
        `</g>`;
      y += 25 * S;
    });
    out += `</g>`;
  }
  return out + footer(ctx.lang, ctx.fxApproximate) + '</svg>';
}
