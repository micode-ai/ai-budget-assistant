import { buttonColors, type ButtonVariant } from '../buttonColors';
import { lightColors, darkColors, type ThemeColors } from '@/theme/colors';
import { contrastRatio, deriveAccentColors } from '@/theme/deriveAccent';
import { DEFAULT_ACCENT, PRESET_ACCENTS } from '@/theme/presetAccents';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger'];

function theme(isDark: boolean, accent: string | null): ThemeColors {
  const base = isDark ? darkColors : lightColors;
  return accent ? { ...base, ...deriveAccentColors(base, accent, isDark) } : base;
}

describe('buttonColors', () => {
  for (const isDark of [false, true]) {
    for (const accent of [null, DEFAULT_ACCENT, ...PRESET_ACCENTS]) {
      it(`${isDark ? 'dark' : 'light'} ${accent ?? 'default'}: every enabled variant's label passes AA`, () => {
        const c = theme(isDark, accent);
        for (const v of VARIANTS) {
          const { background, foreground } = buttonColors(v, false, c);
          // Unfilled variants sit on whatever card they are placed on.
          const grounds = background === 'transparent' ? [c.surface, c.background] : [background];
          for (const g of grounds) {
            expect({ v, ratio: contrastRatio(foreground, g) >= 4.5 }).toEqual({ v, ratio: true });
          }
        }
      });
    }
  }

  it('disabled filled variants grey out, unfilled ones drop their fill', () => {
    expect(buttonColors('primary', true, lightColors).background).toBe(lightColors.border);
    expect(buttonColors('ghost', true, lightColors).background).toBe('transparent');
    expect(buttonColors('secondary', true, lightColors).border).toBe(lightColors.border);
  });
});
