/** Contract renewal of an insurance policy. Pure, so the service, the cron and the spec share one rule. */
export const POLICY_REMINDER_DAYS = [30, 7] as const;

const DAY_MS = 86_400_000;

function utcDay(d: Date): number {
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);
}

/** `date` moved by whole years, clamped to the month's end (29 Feb). Always counted from the original. */
function addYears(date: Date, years: number): Date {
  const y = date.getUTCFullYear() + years;
  const m = date.getUTCMonth();
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), last)));
}

export interface PolicyDates {
  policyType: string | null;
  policyRenewalDate: Date | null;
  billingCycle: string;
  nextRenewalDate: Date;
}

/**
 * The next renewal: the entered date rolled forward to today or later; without one, the next payment
 * of a yearly policy. Null for other rows — a monthly payment date is not a renewal.
 */
export function policyRenewalDate(p: PolicyDates, today: Date): Date | null {
  if (!p.policyType) return null;
  const base = p.policyRenewalDate;
  if (!base) return p.billingCycle === 'yearly' ? p.nextRenewalDate : null;
  let years = Math.max(0, today.getUTCFullYear() - base.getUTCFullYear());
  if (utcDay(addYears(base, years)) < utcDay(today)) years++;
  return addYears(base, years);
}

/** Days until renewal when a reminder is due today, else null. */
export function policyReminderDays(p: PolicyDates, today: Date): number | null {
  const date = policyRenewalDate(p, today);
  if (!date) return null;
  const days = utcDay(date) - utcDay(today);
  return (POLICY_REMINDER_DAYS as readonly number[]).includes(days) ? days : null;
}
