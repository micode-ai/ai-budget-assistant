import { TextStyle } from 'react-native';

export const fontFamilies = {
  bold: 'Montserrat_700Bold',
  semiBold: 'Montserrat_600SemiBold',
  medium: 'Montserrat_500Medium',
  regular: 'Montserrat_400Regular',
} as const;

export const fontSizes = {
  xs: 11,
  sm: 13,
  base: 15,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
  '5xl': 36,
  display: 48,
} as const;

/**
 * Every font size a literal `fontSize` may use (ABA-897). The named scale above
 * plus the in-between steps the app established in practice - 10, 12 and 14
 * carry chart labels, captions and dense rows hundreds of times, 9 the badge
 * counters, 22 the Wrapped/stat figures - so they are legitimate, while one-off
 * sizes (8, 17, 19, 21, 26, 34, 40, 64) were snapped to the nearest step.
 * Pinned by src/__tests__/fontSizeScaleGuard.test.ts.
 */
export const FONT_SIZE_STEPS: readonly number[] = [
  9, 10, fontSizes.xs, 12, fontSizes.sm, 14, fontSizes.base, fontSizes.md, fontSizes.lg,
  fontSizes.xl, 22, fontSizes['2xl'], fontSizes['3xl'], fontSizes['4xl'], fontSizes['5xl'],
  fontSizes.display,
];

export const lineHeights = {
  tight: 1.2,
  normal: 1.4,
  relaxed: 1.6,
} as const;

export const textStyles = {
  display: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes.display,
  } as TextStyle,
  h1: {
    fontFamily: fontFamilies.bold,
    fontSize: fontSizes['3xl'],
  } as TextStyle,
  h2: {
    fontFamily: fontFamilies.semiBold,
    fontSize: fontSizes['2xl'],
  } as TextStyle,
  h3: {
    fontFamily: fontFamilies.semiBold,
    fontSize: fontSizes.lg,
  } as TextStyle,
  body: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.base,
  } as TextStyle,
  bodyMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.base,
  } as TextStyle,
  bodyLarge: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.md,
  } as TextStyle,
  bodyLargeMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.md,
  } as TextStyle,
  bodyLargeSemiBold: {
    fontFamily: fontFamilies.semiBold,
    fontSize: fontSizes.md,
  } as TextStyle,
  bodySm: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.sm,
  } as TextStyle,
  bodySmMedium: {
    fontFamily: fontFamilies.medium,
    fontSize: fontSizes.sm,
  } as TextStyle,
  caption: {
    fontFamily: fontFamilies.regular,
    fontSize: fontSizes.xs,
  } as TextStyle,
  label: {
    fontFamily: fontFamilies.semiBold,
    fontSize: fontSizes.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  } as TextStyle,
  button: {
    fontFamily: fontFamilies.semiBold,
    fontSize: fontSizes.md,
  } as TextStyle,
  tabLabel: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    // Pin the line box so web (react-native-web) doesn't inflate it to the
    // font's natural ~1.5 line-height, which pushed the label out of the tab
    // bar's fixed height and clipped it.
    lineHeight: 14,
  } as TextStyle,
} as const;
