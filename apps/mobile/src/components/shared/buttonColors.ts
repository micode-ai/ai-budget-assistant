import type { ThemeColors } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonColors {
  background: string;
  foreground: string;
  border: string;
}

/**
 * The fill, ink and border of a shared `Button` (ABA-899). Pure so the WCAG
 * pairs can be tested without rendering: every enabled variant's ink must pass
 * 4.5:1 on its own fill (or on the surface, for the unfilled variants) in both
 * themes and for every accent — see buttonColors.test.ts.
 */
export function buttonColors(variant: ButtonVariant, disabled: boolean, colors: ThemeColors): ButtonColors {
  if (disabled) {
    const filled = variant === 'primary' || variant === 'danger';
    return {
      background: filled ? colors.border : 'transparent',
      foreground: colors.textTertiary,
      border: variant === 'secondary' ? colors.border : 'transparent',
    };
  }
  switch (variant) {
    case 'primary':
      return { background: colors.primary, foreground: colors.textInverse, border: 'transparent' };
    case 'danger':
      return { background: colors.danger, foreground: colors.onSemantic, border: 'transparent' };
    case 'secondary':
      return { background: 'transparent', foreground: colors.textLink, border: colors.primary };
    case 'ghost':
    default:
      return { background: 'transparent', foreground: colors.textLink, border: 'transparent' };
  }
}
