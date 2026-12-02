import type { ThemeColors } from './colors';

export interface HSL {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function hexToHsl(hex: string): HSL {
  const int = parseInt(hex.slice(1), 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: HSL): string {
  const hn = (h % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (sn === 0) {
    r = g = b = ln;
  } else {
    const hue2rgb = (p: number, q: number, t: number): number => {
      let tt = t;
      if (tt < 0) tt += 1;
      if (tt > 1) tt -= 1;
      if (tt < 1 / 6) return p + (q - p) * 6 * tt;
      if (tt < 1 / 2) return q;
      if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
      return p;
    };
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    r = hue2rgb(p, q, hn + 1 / 3);
    g = hue2rgb(p, q, hn);
    b = hue2rgb(p, q, hn - 1 / 3);
  }
  const toHex = (x: number): string =>
    Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function relativeLuminance(hex: string): number {
  const int = parseInt(hex.slice(1), 16);
  const channel = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = channel((int >> 16) & 255);
  const g = channel((int >> 8) & 255);
  const b = channel(int & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two opaque hex colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const DARK_INK = '#1A1D26';
const LIGHT_INK = '#FFFFFF';

/**
 * The foreground (dark ink or white) with the HIGHER contrast on `hex`.
 * It used to switch at luminance 0.4, which kept white text on mid-tone
 * accents where white is the worse choice - the brand orange #E37F2B got
 * 2.86:1 instead of 5.88:1 (the crossover is at ~0.2).
 */
export function readableOn(hex: string): string {
  return contrastRatio(hex, DARK_INK) >= contrastRatio(hex, LIGHT_INK) ? DARK_INK : LIGHT_INK;
}

function adjustL(hex: string, delta: number): string {
  const hsl = hexToHsl(hex);
  return hslToHex({ ...hsl, l: clamp(hsl.l + delta, 0, 100) });
}

/**
 * Moves `hex` darker (on a light ground) or lighter (on a dark ground) in 1%
 * lightness steps until it reaches `min` contrast on `ground`. The hue stays,
 * so a chosen accent remains recognisable as text.
 */
export function ensureContrast(hex: string, ground: string, min = 4.5): string {
  const darken = relativeLuminance(ground) > 0.5;
  let out = hex;
  for (let i = 0; i < 100 && contrastRatio(out, ground) < min; i++) {
    out = adjustL(out, darken ? -1 : 1);
  }
  return out;
}

/**
 * Derives brand-token overrides from a single accent color. Surfaces, text,
 * and borders come from the light/dark base and are NOT touched here.
 * The on-accent foreground (textInverse, messageBubbleUserText) is chosen by
 * luminance so buttons and chat bubbles stay legible for any accent.
 */
/**
 * How far (HSL lightness points) the light theme may deepen an accent to keep
 * white text on it. The default orange needs 17 (#E37F2B -> #A8550F, the
 * "variant A" choice); past this, deepening turns a bright pick into mud
 * (amber -> brown), so the ink switches to dark instead.
 */
const MAX_LIGHT_DEEPEN = 18;

/**
 * The fill a chosen accent is actually painted with, and the ink on it, so the
 * pair passes WCAG AA (4.5:1). Most accents are mid-tones where NEITHER white
 * nor dark ink passes as picked (blue #3B82F6: 3.68 / 4.58, violet: 4.23 /
 * 4.40), so the fill moves, never just the ink.
 *  - light: deepen until white passes, up to MAX_LIGHT_DEEPEN points;
 *    a brighter accent keeps dark ink and is lightened only if it must be.
 *  - dark: dark ink on a bright fill (the accent must also read on #1A1A1A,
 *    which white-carrying fills cannot); a mid-tone is lightened until it passes.
 */
export function accentFill(accentHex: string, isDark: boolean): { fill: string; ink: string } {
  if (!isDark) {
    const deepened = ensureContrast(accentHex, LIGHT_INK);
    if (hexToHsl(accentHex).l - hexToHsl(deepened).l <= MAX_LIGHT_DEEPEN) {
      return { fill: deepened, ink: LIGHT_INK };
    }
  }
  return { fill: ensureContrast(accentHex, DARK_INK), ink: DARK_INK };
}

/**
 * Derives brand-token overrides from a single accent color. Surfaces, text,
 * and borders come from the light/dark base and are NOT touched here.
 * The fill and its ink come from `accentFill`, so buttons, headers and chat
 * bubbles pass AA for any accent; text-coloured uses take `textLink`.
 */
export function deriveAccentColors(
  base: ThemeColors,
  accentHex: string,
  isDark: boolean,
): Partial<ThemeColors> {
  const { fill, ink } = accentFill(accentHex, isDark);
  const { h, s } = hexToHsl(fill);
  const primaryDark = isDark ? adjustL(fill, 14) : adjustL(fill, -12);
  const primaryLight = isDark
    ? hslToHex({ h, s: clamp(s, 0, 55), l: 14 })
    : hslToHex({ h, s: clamp(s, 0, 70), l: 93 });
  const accentToken = adjustL(accentHex, isDark ? 10 : 12);
  // Text-safe variant of the accent, checked against the HARDEST ground text
  // sits on in each theme: surfaceSecondary in light (the greyest), and
  // surfaceElevated in dark (the lightest). Passing there passes everywhere.
  const textLink = ensureContrast(accentHex, isDark ? base.surfaceElevated : base.surfaceSecondary);
  return {
    primary: fill,
    primaryDark,
    primaryLight,
    secondary: fill,
    accent: accentToken,
    textLink,
    // The active tab is an icon + label on the tab bar surface: text rules.
    tabBarActive: textLink,
    messageBubbleUser: fill,
    textInverse: ink,
    messageBubbleUserText: ink,
  };
}
