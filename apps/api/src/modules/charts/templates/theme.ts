import { chartLabel } from '../chart-labels';
import { toIntlLocale } from '../../../common/utils/app-locale';

export { toIntlLocale };

export const W = 1080;
export const H = 1350;
/** The approved mockup is 300 px wide; everything is designed there and scaled. */
export const S = 3.6;
export const MARGIN = 22 * S;

export const COLORS = {
  title: '#9AA0B4',
  secondary: '#9AA0B4',
  axis: '#6B7190',
  chip: '#FF9A6B',
  headline: '#FFFFFF',
  previous: '#4A4F66',
  brandDot: '#E37F2B',
};

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Emoji, skin tones, variation selectors, ZWJ and keycap marks: the bundled font has no glyphs for them (tofu). */
const NON_RENDERABLE =
  /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}]/gu;

/** The one sanitiser for user strings drawn on a chart: strips emoji, collapses spaces, truncates by code points. */
export function truncateLabel(s: string, max = 22, fallback = ''): string {
  const clean = s.replace(NON_RENDERABLE, '').replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  const chars = Array.from(clean);
  return chars.length <= max ? clean : chars.slice(0, max - 1).join('') + '…';
}

export function formatAmount(amount: number, currency: string, locale: string): string {
  // App codes (`br`, `ua`) go through the mapping; full BCP-47 tags pass as-is.
  const tag = locale.includes('-') ? locale : toIntlLocale(locale);
  return new Intl.NumberFormat(tag, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function defs(): string {
  return (
    '<defs>' +
    '<linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB36B"/><stop offset="1" stop-color="#E5486B"/></linearGradient>' +
    '<linearGradient id="lB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFB36B"/><stop offset="1" stop-color="#E5486B"/></linearGradient>' +
    '<radialGradient id="bgB" cx=".85" cy="0" r="1"><stop offset="0" stop-color="#2A1E3F"/><stop offset="1" stop-color="#0E0F17"/></radialGradient>' +
    `<filter id="glow"><feGaussianBlur stdDeviation="${3 * S}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    '</defs>'
  );
}

export function svgOpen(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter">` +
    defs() +
    `<rect width="${W}" height="${H}" fill="url(#bgB)"/>`
  );
}

export function header(title: string, headline: string): string {
  return (
    `<text x="${MARGIN}" y="${38 * S}" font-size="${11 * S}" fill="${COLORS.title}" font-weight="500" letter-spacing="${S}">${escapeXml(title.toUpperCase())}</text>` +
    `<text x="${MARGIN}" y="${74 * S}" font-size="${32 * S}" font-weight="700" fill="${COLORS.headline}" letter-spacing="${-0.5 * S}">${escapeXml(headline)}</text>`
  );
}

export function footer(lang: string, fxApproximate: boolean): string {
  const y = H - 16.5 * S;
  let out = '';
  if (fxApproximate) {
    out += `<text x="${MARGIN}" y="${H - 38 * S}" font-size="${8.5 * S}" fill="${COLORS.axis}">${escapeXml(chartLabel(lang, 'approxNote'))}</text>`;
  }
  out +=
    `<circle cx="${MARGIN + 6 * S}" cy="${H - 20 * S}" r="${6 * S}" fill="${COLORS.brandDot}"/>` +
    `<text x="${MARGIN + 17 * S}" y="${y}" font-size="${9.5 * S}" font-weight="700" fill="${COLORS.axis}">${escapeXml(chartLabel(lang, 'appName'))}</text>` +
    `<text x="${W - MARGIN}" y="${y}" text-anchor="end" font-size="${9 * S}" fill="${COLORS.axis}">ai-budget.pl</text>`;
  return out;
}
