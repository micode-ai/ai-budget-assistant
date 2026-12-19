import type { NotificationType } from '@budget/shared-types';

/** Logging nudges the user's own away mode silences. Security, due-bill, budget and shared pushes are never listed. */
export const PAUSABLE_NOTIFICATION_TYPES: ReadonlySet<string> = new Set([
  'tracking_gap_reminder',
  'activation_nudge',
  'monthly_wrapped',
  'month_end_closeout',
]);

const MAX_PAUSE_DAYS = 365;
const DAY_MS = 86_400_000;

export function isPausedType(type: NotificationType | string | null | undefined): boolean {
  return !!type && PAUSABLE_NOTIFICATION_TYPES.has(type);
}

export function isNudgePaused(pausedUntil: Date | null | undefined, now: Date = new Date()): boolean {
  return !!pausedUntil && pausedUntil.getTime() > now.getTime();
}

/** True when this push must be dropped for this user. */
export function shouldSuppressNudge(
  user: { nudgesPausedUntil?: Date | null } | null | undefined,
  type: NotificationType | string | null | undefined,
  now: Date = new Date(),
): boolean {
  return isPausedType(type) && isNudgePaused(user?.nudgesPausedUntil, now);
}

/** `YYYY-MM-DD` -> end of that UTC day. Throws RangeError for an invalid, past or >365-day-ahead date. */
export function parsePauseDate(input: string, now: Date = new Date()): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (!m) throw new RangeError('nudgesPausedUntil must be YYYY-MM-DD');
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const end = new Date(Date.UTC(y, mo - 1, d, 23, 59, 59, 999));
  if (end.getUTCFullYear() !== y || end.getUTCMonth() !== mo - 1 || end.getUTCDate() !== d) {
    throw new RangeError('nudgesPausedUntil is not a real date');
  }
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (end.getTime() < todayStart) throw new RangeError('nudgesPausedUntil must not be in the past');
  if (end.getTime() - todayStart > MAX_PAUSE_DAYS * DAY_MS) {
    throw new RangeError(`nudgesPausedUntil must be within ${MAX_PAUSE_DAYS} days`);
  }
  return end;
}
