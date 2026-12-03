import type { AffordabilityVerdict, WishlistItem } from '@budget/shared-types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** The API's presets (`CreateWishlistItemApiDto.waitHours`): 24 h, 7 days, 30 days. */
export const WAIT_PRESETS = [
  { hours: 24, labelKey: 'wishlist.wait24h' },
  { hours: 168, labelKey: 'wishlist.wait7d' },
  { hours: 720, labelKey: 'wishlist.wait30d' },
] as const;

/** A custom wait is typed in whole days; the API caps waitHours at 8760 (one year). */
export const CUSTOM_DAYS_MAX = 365;

export type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Whole days 1..365 from a text field, or null when the text is not one. */
export function parseCustomDays(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= 1 && n <= CUSTOM_DAYS_MAX ? n : null;
}

/** A positive price with at most two decimals; a comma is accepted as the decimal mark. */
export function parsePrice(text: string): number | null {
  const normalized = text.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const n = Number(normalized);
  return n > 0 && Number.isFinite(n) ? n : null;
}

/**
 * The status the screen shows. The cron that flips WAITING → READY runs hourly,
 * so for up to an hour a row can still say WAITING after its wait has ended —
 * the screen treats that as ready rather than counting down past zero.
 */
export function displayStatus(item: Pick<WishlistItem, 'status' | 'remindAt'>, now: number): 'waiting' | 'ready' {
  if (item.status === 'READY') return 'ready';
  return Date.parse(item.remindAt) <= now ? 'ready' : 'waiting';
}

/** Open items split for the two sections, each soonest-first. */
export function splitOpenItems(items: WishlistItem[], now: number): { waiting: WishlistItem[]; ready: WishlistItem[] } {
  const waiting: WishlistItem[] = [];
  const ready: WishlistItem[] = [];
  for (const item of items) {
    if (item.status !== 'WAITING' && item.status !== 'READY') continue;
    (displayStatus(item, now) === 'ready' ? ready : waiting).push(item);
  }
  const byRemind = (a: WishlistItem, b: WishlistItem) => Date.parse(a.remindAt) - Date.parse(b.remindAt);
  return { waiting: waiting.sort(byRemind), ready: ready.sort(byRemind) };
}

/**
 * Time left until `remindAt`, as at most two units ("3d 4h", "5h 12m", "12m").
 * Under a minute reads as "<1m"; an ended wait returns null.
 */
export function formatTimeLeft(remindAt: string, now: number, t: Translate): string | null {
  const left = Date.parse(remindAt) - now;
  if (!Number.isFinite(left) || left <= 0) return null;
  const days = Math.floor(left / DAY_MS);
  const hours = Math.floor((left % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((left % HOUR_MS) / MINUTE_MS);
  if (days > 0) {
    return hours > 0
      ? `${t('wishlist.unitDays', { n: days })} ${t('wishlist.unitHours', { n: hours })}`
      : t('wishlist.unitDays', { n: days });
  }
  if (hours > 0) {
    return minutes > 0
      ? `${t('wishlist.unitHours', { n: hours })} ${t('wishlist.unitMinutes', { n: minutes })}`
      : t('wishlist.unitHours', { n: hours });
  }
  return minutes > 0 ? t('wishlist.unitMinutes', { n: minutes }) : t('wishlist.lessThanMinute');
}

/** Share of the wait already elapsed, 0..1 (for the progress bar). */
export function waitProgress(item: Pick<WishlistItem, 'remindAt' | 'waitHours'>, now: number): number {
  const end = Date.parse(item.remindAt);
  const total = item.waitHours * HOUR_MS;
  if (!Number.isFinite(end) || total <= 0) return 1;
  const elapsed = total - (end - now);
  return Math.min(1, Math.max(0, elapsed / total));
}

/** Label for a wait length: a preset's own label, else "N days" / "N hours". */
export function waitLabel(waitHours: number, t: Translate): string {
  const preset = WAIT_PRESETS.find((p) => p.hours === waitHours);
  if (preset) return t(preset.labelKey);
  if (waitHours % 24 === 0) return t('wishlist.waitDays', { count: waitHours / 24 });
  return t('wishlist.waitHours', { count: waitHours });
}

/**
 * The Safe-to-Spend verdict as one neutral sentence. The model behind it is a
 * projection, so the copy states what the numbers say ("fits", "more than is
 * left") and never tells the user what to do. `null` = no line at all.
 */
export function verdictText(
  verdict: AffordabilityVerdict | null | undefined,
  t: Translate,
  formatDate: (iso: string) => string,
): string | null {
  if (!verdict) return null;
  switch (verdict.reasonCode) {
    case 'within_safe':
      return t('wishlist.verdictWithinSafe');
    case 'within_available_tight':
      return t('wishlist.verdictTight');
    case 'over_available':
      return t('wishlist.verdictOver');
    case 'delays_goal':
      return verdict.goalImpact
        ? t('wishlist.verdictDelaysGoal', { goal: verdict.goalImpact.goalName, count: verdict.goalImpact.slipDays })
        : t('wishlist.verdictTight');
    case 'wait_until_income':
      return verdict.suggestedDate
        ? t('wishlist.verdictAfterIncome', { date: formatDate(verdict.suggestedDate) })
        : t('wishlist.verdictAfterIncomeNoDate');
    case 'currency_unconvertible':
      return t('wishlist.verdictNoRate', { currency: verdict.currencyCode });
    default:
      return null;
  }
}

/** "Saved by waiting" as a sorted list of non-zero per-currency totals (never summed across currencies). */
export function savedEntries(saved: Record<string, number> | undefined): { currency: string; amount: number }[] {
  if (!saved) return [];
  return Object.entries(saved)
    .filter(([, amount]) => amount > 0)
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => b.amount - a.amount || a.currency.localeCompare(b.currency));
}
