import type { TFunction } from 'i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { TripRecap } from '@budget/shared-types';
import type { ShareCardLine } from '@/components/share/ShareImageCard';

/** Local calendar date from a `YYYY-MM-DD` string — never `new Date(string)`, which shifts the day in UTC. */
function formatDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Card lines. Group figures only — never a member name or a per-member amount (privacy decision). */
export function buildRecapLines(recap: TripRecap, t: TFunction): ShareCardLine[] {
  const cur = recap.currencyCode;
  const lines: ShareCardLine[] = [
    { emoji: '💰', label: t('trip.recapTotal'), value: formatCurrency(recap.total, cur) },
    { emoji: '👥', label: t('trip.recapPerPerson'), value: formatCurrency(recap.perPerson, cur) },
    {
      emoji: '📅',
      label: t('trip.recapPerPersonDay', { days: recap.dayCount }),
      value: formatCurrency(recap.perPersonPerDay, cur),
    },
  ];
  if (recap.biggestDay) {
    lines.push({
      emoji: '🔥',
      label: t('trip.recapBiggestDay', { date: formatDay(recap.biggestDay.date) }),
      value: formatCurrency(recap.biggestDay.amount, cur),
    });
  }
  for (const c of recap.topCategories) {
    lines.push({ emoji: '🏷️', label: c.name, value: `${c.percent}%` });
  }
  return lines;
}

export function buildRecapFooter(recap: TripRecap, t: TFunction): string {
  return recap.fxApproximate ? t('trip.recapApproximate') : t('trip.recapFooter');
}

/** Plain-text fallback for web / a failed image share. */
export function buildRecapText(recap: TripRecap, t: TFunction, tripName: string, link: string): string {
  const body = buildRecapLines(recap, t).map((l) => `${l.emoji} ${l.label}: ${l.value}`);
  return [t('trip.recapTitle', { name: tripName }), '', ...body, '', buildRecapFooter(recap, t), link].join('\n');
}
