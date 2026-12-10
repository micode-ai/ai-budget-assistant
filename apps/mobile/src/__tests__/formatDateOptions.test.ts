import { formatDate } from '@budget/shared-utils';

// Intl throws "Invalid option" when dateStyle/timeStyle is mixed with year/month/day.
// formatDate's own defaults must never be merged into a style the caller picked: the
// merchant detail page crashed on web with exactly that (1.56.0).
describe('formatDate options', () => {
  const d = new Date(2026, 11, 10);

  it('formats with the default year/month/day', () => {
    expect(formatDate(d, undefined, 'en-US')).toBe('Dec 10, 2026');
  });

  it('accepts dateStyle without throwing', () => {
    expect(() => formatDate(d, { dateStyle: 'medium' }, 'en-US')).not.toThrow();
    expect(formatDate(d, { dateStyle: 'medium' }, 'en-US')).toBe('Dec 10, 2026');
  });

  it('still lets a caller override a single default field', () => {
    expect(formatDate(d, { month: 'long' }, 'en-US')).toBe('December 10, 2026');
  });
});
