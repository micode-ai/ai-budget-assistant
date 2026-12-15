import { dayDrillDownParams } from '../dayDrillDown';

describe('dayDrillDownParams', () => {
  it('opens the tapped day at the day level, covering the whole local day', () => {
    const p = dayDrillDownParams('2026-12-12', 'PLN');
    expect(p.level).toBe('day');
    expect(p.currencyCode).toBe('PLN');
    expect(new Date(p.startDate).getTime()).toBe(new Date(2026, 11, 12, 0, 0, 0, 0).getTime());
    expect(new Date(p.endDate).getTime()).toBe(new Date(2026, 11, 12, 23, 59, 59, 999).getTime());
  });
});
