import type { Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

export const createStyles = (theme: Theme) => ({
  bulkActionBar: {
    flexDirection: 'row' as const,
    justifyContent: 'space-around' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  bulkActionButton: {
    flex: 1,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
  },
  bulkActionText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  bulkActionTextDisabled: {
    color: theme.colors.textDisabled,
  },
});
