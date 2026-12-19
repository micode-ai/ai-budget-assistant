import { isNudgePaused, parsePauseDate, shouldSuppressNudge } from './nudge-pause.util';

const now = new Date('2026-12-20T10:00:00Z');

describe('nudge-pause', () => {
  it('parses to end of the UTC day', () => {
    expect(parsePauseDate('2026-12-27', now).toISOString()).toBe('2026-12-27T23:59:59.999Z');
  });
  it('accepts today', () => {
    expect(() => parsePauseDate('2026-12-20', now)).not.toThrow();
  });
  it.each(['2026-12-19', '2026-02-30', 'tomorrow', '2028-01-01'])('rejects %s', (v) => {
    expect(() => parsePauseDate(v, now)).toThrow(RangeError);
  });
  it('isNudgePaused is false for null and elapsed dates', () => {
    expect(isNudgePaused(null, now)).toBe(false);
    expect(isNudgePaused(new Date('2026-12-20T09:00:00Z'), now)).toBe(false);
    expect(isNudgePaused(new Date('2026-12-21T00:00:00Z'), now)).toBe(true);
  });
  it('suppresses only logging nudges', () => {
    const u = { nudgesPausedUntil: new Date('2026-12-30T00:00:00Z') };
    expect(shouldSuppressNudge(u, 'tracking_gap_reminder', now)).toBe(true);
    expect(shouldSuppressNudge(u, 'monthly_wrapped', now)).toBe(true);
    expect(shouldSuppressNudge(u, 'budget_alert', now)).toBe(false);
    expect(shouldSuppressNudge(u, 'shared_expense', now)).toBe(false);
    expect(shouldSuppressNudge(u, undefined, now)).toBe(false);
    expect(shouldSuppressNudge({ nudgesPausedUntil: null }, 'tracking_gap_reminder', now)).toBe(false);
  });
});
