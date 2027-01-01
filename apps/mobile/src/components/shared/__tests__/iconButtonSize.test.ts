import { ICON_BUTTON_TOUCH, iconButtonOverhang } from '../iconButtonSize';

describe('iconButtonOverhang', () => {
  it('adds up to the full touch area around a small circle', () => {
    for (const size of [24, 34, 36, 48]) expect(size + 2 * iconButtonOverhang(size)).toBe(ICON_BUTTON_TOUCH);
  });

  it('never goes negative for a circle larger than the touch area', () => {
    expect(iconButtonOverhang(60)).toBe(0);
  });
});
