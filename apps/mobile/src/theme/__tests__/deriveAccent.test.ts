import { hexToHsl, hslToHex, relativeLuminance, readableOn, deriveAccentColors } from '../deriveAccent';
import { lightColors, darkColors } from '../colors';

describe('hex <-> hsl', () => {
  it('round-trips clean colors within 1 unit', () => {
    for (const hex of ['#3B82F6', '#E37F2B', '#10B981', '#EC4899']) {
      const back = hslToHex(hexToHsl(hex));
      // allow ±1 per channel from rounding
      const a = parseInt(hex.slice(1), 16);
      const b = parseInt(back.slice(1), 16);
      const dr = Math.abs(((a >> 16) & 255) - ((b >> 16) & 255));
      const dg = Math.abs(((a >> 8) & 255) - ((b >> 8) & 255));
      const db = Math.abs((a & 255) - (b & 255));
      expect(Math.max(dr, dg, db)).toBeLessThanOrEqual(1);
    }
  });

  it('parses white and black', () => {
    expect(hexToHsl('#FFFFFF').l).toBeGreaterThan(99);
    expect(hexToHsl('#000000').l).toBeLessThan(1);
  });
});

describe('readableOn', () => {
  it('returns dark text on light backgrounds', () => {
    expect(readableOn('#FFFFFF')).toBe('#1A1D26');
    expect(readableOn('#FFD54A')).toBe('#1A1D26');
  });
  it('picks dark ink on mid-tone accents where white fails (brand orange 2.86 vs 5.88)', () => {
    expect(readableOn('#E37F2B')).toBe('#1A1D26');
    expect(readableOn('#22C55E')).toBe('#1A1D26');
  });
  it('returns white text on dark backgrounds', () => {
    expect(readableOn('#000000')).toBe('#FFFFFF');
  });
});

describe('deriveAccentColors', () => {
  it('deepens a mid-tone accent in light mode so white text passes on it', () => {
    const out = deriveAccentColors(lightColors, '#3B82F6', false);
    // Same hue, darker: blue #3B82F6 carries white at only 3.68:1 as picked.
    expect(hexToHsl(out.primary!).l).toBeLessThan(hexToHsl('#3B82F6').l);
    expect(Math.abs(hexToHsl(out.primary!).h - hexToHsl('#3B82F6').h)).toBeLessThan(3);
    // The active tab is text, so it takes the contrast-safe link variant.
    expect(out.tabBarActive).toBe(out.textLink);
    expect(out.messageBubbleUser).toBe(out.primary);
    expect(out.textInverse).toBe('#FFFFFF');
    expect(out.messageBubbleUserText).toBe('#FFFFFF');
  });

  it('uses dark on-accent text for a light accent', () => {
    const out = deriveAccentColors(lightColors, '#FFD54A', false);
    expect(out.textInverse).toBe('#1A1D26');
  });

  it('darkens primaryDark in light mode and lightens it in dark mode', () => {
    const accent = '#3B82F6';
    const light = deriveAccentColors(lightColors, accent, false);
    const dark = deriveAccentColors(darkColors, accent, true);
    expect(hexToHsl(light.primaryDark!).l).toBeLessThan(hexToHsl(light.primary!).l);
    expect(hexToHsl(dark.primaryDark!).l).toBeGreaterThan(hexToHsl(dark.primary!).l);
  });

  it('only returns brand tokens (no surfaces/borders)', () => {
    const out = deriveAccentColors(lightColors, '#3B82F6', false);
    expect(out.background).toBeUndefined();
    expect(out.border).toBeUndefined();
    expect(out.textPrimary).toBeUndefined();
  });
});
