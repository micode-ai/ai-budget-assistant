import type { Theme } from '@/theme';

export const createStyles = (theme: Theme) => ({
  mapContainer: { flex: 1 },
  map: { flex: 1 },
  mapBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
  },
  mapBannerText: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
