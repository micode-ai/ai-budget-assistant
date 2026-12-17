import type { Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

export const createStyles = (theme: Theme) => ({
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end' as const,
  },
  modalSheet: {
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[5],
    // paddingBottom is inline (`sheetPaddingBottom`): base + insets.bottom (ABA-483).
  },
  modalHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[3],
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  modalAction: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.primary,
  },
  modalRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
  },
  modalRowText: {
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  modalEmpty: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    paddingVertical: theme.spacing[4],
  },
});
