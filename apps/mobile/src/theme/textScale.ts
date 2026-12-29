import type { TextStyle } from 'react-native';

/**
 * In-app "Text size" (device-local). One multiplier, applied where every
 * `Text` is rendered (see installTextScale.ts), so no screen needs its own code.
 */
export type TextSizeLevel = 'default' | 'large' | 'xlarge';

export const TEXT_SIZE_LEVELS: readonly TextSizeLevel[] = ['default', 'large', 'xlarge'];

export const TEXT_SIZE_MULTIPLIER: Record<TextSizeLevel, number> = {
  default: 1,
  large: 1.15,
  xlarge: 1.3,
};

/** The OS font scale and the in-app multiplier together never exceed this, or the OS scale alone if it is larger. */
export const MAX_COMBINED_TEXT_SCALE = 1.4;

export function isTextSizeLevel(v: unknown): v is TextSizeLevel {
  return typeof v === 'string' && (TEXT_SIZE_LEVELS as readonly string[]).includes(v);
}

/**
 * `maxFontSizeMultiplier` for native Text: React Native multiplies the style
 * size by the OS font scale, capped by this value. Capping at
 * MAX / userMultiplier keeps (OS scale x in-app multiplier) <= MAX. An OS scale already above MAX is
 * kept as it is: choosing a larger text must not make it smaller.
 */
export function maxOsFontScaleFor(level: TextSizeLevel, osScale = 1): number {
  return Math.max(1, Math.max(MAX_COMBINED_TEXT_SCALE, osScale) / TEXT_SIZE_MULTIPLIER[level]);
}

/** Scale `fontSize` and an explicit `lineHeight` of a flattened style. */
export function scaleTextStyle(style: TextStyle | undefined, level: TextSizeLevel): TextStyle | undefined {
  const m = TEXT_SIZE_MULTIPLIER[level];
  if (!style || m === 1) return style;
  const out: TextStyle = { ...style };
  if (typeof style.fontSize === 'number') out.fontSize = Math.round(style.fontSize * m * 10) / 10;
  if (typeof style.lineHeight === 'number') out.lineHeight = Math.round(style.lineHeight * m * 10) / 10;
  return out;
}
