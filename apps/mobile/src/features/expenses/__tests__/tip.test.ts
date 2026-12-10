import { activeTipPercent, applyTip, tipFromPercent } from '../tip';

describe('tip', () => {
  it('computes a percentage tip rounded to cents', () => {
    expect(tipFromPercent(48.5, 10)).toBe(4.85);
    expect(tipFromPercent(33.33, 15)).toBe(5);
  });

  it('gives 0 for an unusable bill or percent', () => {
    expect(tipFromPercent(0, 10)).toBe(0);
    expect(tipFromPercent(NaN, 10)).toBe(0);
    expect(tipFromPercent(10, -5)).toBe(0);
  });

  it('adds the tip to the total and records it separately', () => {
    expect(applyTip(100, 15)).toEqual({ amount: 115, tipAmount: 15 });
  });

  it('records nothing for an empty tip', () => {
    expect(applyTip(100, 0)).toEqual({ amount: 100, tipAmount: undefined });
    expect(applyTip(100, NaN)).toEqual({ amount: 100, tipAmount: undefined });
  });

  it('finds the chip matching the current tip', () => {
    expect(activeTipPercent(100, 10)).toBe(10);
    expect(activeTipPercent(100, 11)).toBeNull();
    expect(activeTipPercent(100, 0)).toBeNull();
  });
});
