import type { Theme } from '@/theme';

export const createStyles = (theme: Theme) => ({
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[3],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary, flexShrink: 1 },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  list: { maxHeight: 360 },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowMain: { flex: 1 },
  rowText: { ...theme.textStyles.body, color: theme.colors.textPrimary, flexShrink: 1 },
  rowSub: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary },
  rowAmount: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  danger: { color: theme.colors.danger },
  summary: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, marginBottom: theme.spacing[2] },
  note: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, paddingVertical: theme.spacing[2] },
  actions: { flexDirection: 'row' as const, gap: theme.spacing[3], marginTop: theme.spacing[3] },
  action: { flex: 1 },
});
