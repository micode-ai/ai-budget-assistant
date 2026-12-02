/**
 * Built-in default accent: the brand orange. null selects it. The dark theme
 * renders it as is; the light theme deepens it to lightColors.primary so white
 * text on it passes WCAG AA (see colors.ts).
 */
export const DEFAULT_ACCENT = '#E37F2B';

/** Curated preset accents shown as swatches (excludes the default, which has its own swatch). */
export const PRESET_ACCENTS: string[] = [
  '#EF4444', // red
  '#EC4899', // pink
  '#A855F7', // purple
  '#6366F1', // indigo
  '#3B82F6', // blue
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#22C55E', // green
  '#EAB308', // amber
  '#F97316', // deep orange
  '#8B5CF6', // violet
  '#0EA5E9', // sky
];
