import { formatActionDate } from '../actionDate';

const expected = (locale: string) =>
  new Date(2026, 10, 15, 12).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

describe('formatActionDate', () => {
  it('writes a midnight-UTC timestamp in the app language, not as raw ISO', () => {
    expect(formatActionDate('2026-11-15T00:00:00.000Z', 'pl')).toBe(expected('pl'));
    expect(formatActionDate('2026-11-15T00:00:00.000Z', 'en')).toBe('Nov 15, 2026');
  });

  it('keeps the calendar day of a date-only value whatever the timezone', () => {
    // Fails west of UTC if either value goes through `new Date(string)`.
    expect(formatActionDate('2026-11-15', 'en')).toBe('Nov 15, 2026');
    expect(formatActionDate('2026-11-15T00:00:00Z', 'en')).toBe('Nov 15, 2026');
  });

  it('maps app locale codes that Intl reads as another language', () => {
    expect(formatActionDate('2026-11-15', 'br')).toBe(expected('pt-BR'));
    expect(formatActionDate('2026-11-15', 'ua')).toBe(expected('uk'));
  });

  it('formats a timestamp that carries a real time', () => {
    expect(formatActionDate('2026-11-15T12:30:00', 'en')).toBe('Nov 15, 2026');
  });

  it('returns null without a value and leaves text that is not a date alone', () => {
    expect(formatActionDate(undefined, 'en')).toBeNull();
    expect(formatActionDate('', 'en')).toBeNull();
    expect(formatActionDate('2026-02-31', 'en')).toBe('2026-02-31');
    expect(formatActionDate('yesterday', 'en')).toBe('yesterday');
  });
});
