import { activeSnooze, snoozeDate } from '../debtReminders';

const NOW = new Date(2026, 11, 30, 23, 30);

describe('debt reminder snooze', () => {
  it('counts calendar days across a year end in local time', () => {
    expect(snoozeDate(3, NOW)).toBe('2027-01-02');
  });

  it('treats a passed snooze as none', () => {
    expect(activeSnooze('2026-12-29', NOW)).toBeNull();
    expect(activeSnooze('2026-12-30', NOW)).toBe('2026-12-30');
    expect(activeSnooze(null, NOW)).toBeNull();
  });
});
