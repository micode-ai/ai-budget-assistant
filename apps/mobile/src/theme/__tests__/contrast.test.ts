/**
 * WCAG AA contrast floor for the theme tokens that carry TEXT.
 *
 * Every pair below was measured failing before this test existed: white on
 * the brand orange was 2.86:1, textTertiary 2.53:1, success/danger as amount
 * text 2.78:1, warning 2.03:1. A token change that drops any pair back under
 * 4.5:1 fails here instead of shipping, for the default theme and for every
 * preset accent in both modes.
 */
import { lightColors, darkColors, type ThemeColors } from '../colors';
import { contrastRatio, deriveAccentColors, ensureContrast, readableOn } from '../deriveAccent';
import { DEFAULT_ACCENT, PRESET_ACCENTS } from '../presetAccents';

const AA = 4.5;

function themeFor(isDark: boolean, accent: string | null): ThemeColors {
  const base = isDark ? darkColors : lightColors;
  return accent ? { ...base, ...deriveAccentColors(base, accent, isDark) } : base;
}

function expectPass(label: string, fg: string, bg: string) {
  const ratio = contrastRatio(fg, bg);
  // The label makes a failure name the pair, not just print two numbers.
  expect({ pair: label, pass: ratio >= AA }).toEqual({ pair: label, pass: true });
}

/** Text-on-ground pairs every theme must pass. */
function accentPairs(c: ThemeColors): [string, string, string][] {
  return [
    ['textInverse on primary', c.textInverse, c.primary],
    ['messageBubbleUserText on messageBubbleUser', c.messageBubbleUserText, c.messageBubbleUser],
    ['textLink on surface', c.textLink, c.surface],
    ['textLink on background', c.textLink, c.background],
    ['tabBarActive on surface', c.tabBarActive, c.surface],
  ];
}

function neutralPairs(c: ThemeColors): [string, string, string][] {
  return [
    ['textPrimary on surface', c.textPrimary, c.surface],
    ['textSecondary on surface', c.textSecondary, c.surface],
    ['textTertiary on surface', c.textTertiary, c.surface],
    ['textTertiary on background', c.textTertiary, c.background],
    ['tabBarInactive on surface', c.tabBarInactive, c.surface],
  ];
}

describe('theme contrast (WCAG AA, 4.5:1)', () => {
  for (const isDark of [false, true]) {
    const mode = isDark ? 'dark' : 'light';

    it(`${mode} default theme: neutral text tokens`, () => {
      const c = themeFor(isDark, null);
      for (const [label, fg, bg] of neutralPairs(c)) expectPass(label, fg, bg);
    });

    it(`${mode} default theme: accent text tokens`, () => {
      const c = themeFor(isDark, null);
      for (const [label, fg, bg] of accentPairs(c)) expectPass(label, fg, bg);
    });

    it.each(PRESET_ACCENTS.concat(DEFAULT_ACCENT))(`${mode} preset accent %s`, (accent) => {
      const c = themeFor(isDark, accent);
      for (const [label, fg, bg] of accentPairs(c)) expectPass(`${accent} ${label}`, fg, bg);
    });
  }

  it('light semantic colours read as text on surface and on their own tint, and carry white text', () => {
    const c = lightColors;
    const semantic: [string, string, string][] = [
      ['success', c.success, c.successLight],
      ['danger', c.danger, c.dangerLight],
      ['warning', c.warning, c.warningLight],
    ];
    for (const [name, color, tint] of semantic) {
      expectPass(`${name} on surface`, color, c.surface);
      expectPass(`${name} on background`, color, c.background);
      expectPass(`${name} on ${name}Light`, color, tint);
      expectPass(`onSemantic on ${name}`, c.onSemantic, color);
    }
    expectPass('info on surface', c.info, c.surface);
  });

  it('dark semantic colours read as text on the dark surfaces and carry onSemantic ink', () => {
    const c = darkColors;
    for (const [name, color] of [['success', c.success], ['danger', c.danger], ['warning', c.warning], ['info', c.info]] as const) {
      expectPass(`${name} on surface`, color, c.surface);
      expectPass(`${name} on surfaceElevated`, color, c.surfaceElevated);
      expectPass(`onSemantic on ${name}`, c.onSemantic, color);
    }
  });

  it('light primary also reads as text on its own tint (selected chips)', () => {
    expectPass('primary on primaryLight', lightColors.primary, lightColors.primaryLight);
    expectPass('primary on surfaceSecondary', lightColors.primary, lightColors.surfaceSecondary);
  });
});

describe('ensureContrast', () => {
  it('leaves a passing colour unchanged', () => {
    expect(ensureContrast('#1A1D26', '#FFFFFF')).toBe('#1A1D26');
  });

  it('darkens on a light ground and lightens on a dark one until it passes', () => {
    const onLight = ensureContrast('#22C55E', '#FFFFFF');
    const onDark = ensureContrast('#6366F1', '#252525');
    expect(contrastRatio(onLight, '#FFFFFF')).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(onDark, '#252525')).toBeGreaterThanOrEqual(AA);
  });
});

describe('readableOn always returns the better of the two inks', () => {
  it.each(PRESET_ACCENTS.concat(DEFAULT_ACCENT, lightColors.primary))('%s', (accent) => {
    const chosen = readableOn(accent);
    const other = chosen === '#FFFFFF' ? '#1A1D26' : '#FFFFFF';
    expect(contrastRatio(chosen, accent)).toBeGreaterThanOrEqual(contrastRatio(other, accent));
  });
});
