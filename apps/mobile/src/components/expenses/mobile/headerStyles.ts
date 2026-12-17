import type { Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

export const createStyles = (theme: Theme) => ({
  segmentedControlRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginHorizontal: theme.spacing[4],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[1],
    gap: theme.spacing[2],
  },
  segmentedControl: {
    flex: 1,
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: 3,
  },
  searchToggleButton: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  searchIcon: {
    marginRight: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  searchClearButton: {
    marginLeft: theme.spacing[1],
    padding: 2,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: theme.spacing[2],
    alignItems: 'center' as const,
    borderRadius: theme.borderRadius.md,
  },
  segmentButtonActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.sm,
  },
  segmentText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
  },
  segmentTextActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600' as const,
  },
  multiSelectHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[1],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: theme.spacing[4],
    ...theme.shadows.sm,
  },
  multiSelectCancel: {
    minWidth: 60,
  },
  multiSelectCancelText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.primary,
  },
  multiSelectCountColumn: {
    alignItems: 'center' as const,
  },
  multiSelectCount: {
    fontSize: 15,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  multiSelectSelectAll: {
    minWidth: 60,
    alignItems: 'flex-end' as const,
  },
  multiSelectSelectAllText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.primary,
  },
});
