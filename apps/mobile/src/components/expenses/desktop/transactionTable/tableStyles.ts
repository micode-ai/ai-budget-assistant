import type { Theme } from '@/theme';

export const TABLE_MIN_WIDTH = 940;

export const createStyles = (theme: Theme) => ({
  root: {
    flex: 1,
  },
  verticalScroll: {
    flex: 1,
  },
  verticalContent: {
    flexGrow: 1,
  },
  horizontalContent: {
    minWidth: TABLE_MIN_WIDTH,
    // Fill the pane when there is room to spare, instead of stopping at the
    // columns' natural width and leaving dead space to the right of the last
    // column. Below TABLE_MIN_WIDTH the minWidth wins and it scrolls instead.
    flexGrow: 1,
  },
  table: {
    minWidth: TABLE_MIN_WIDTH,
    flexGrow: 1,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[6],
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
    // Sticks to the top of the ONE page scroll, so the column labels survive
    // a long ledger without reintroducing a second scroller. Needs its own
    // opaque background or the rows would show through it, and a zIndex or
    // the rows would paint over it. `position: 'sticky'` is web-only and this
    // component is only ever reached through ExpensesView.web.tsx.
    position: 'sticky' as unknown as 'absolute',
    top: 0,
    zIndex: 2,
    backgroundColor: theme.colors.background,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  dayHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
    marginTop: theme.spacing[3],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
  },
  dayLabel: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  daySubtotal: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[2.5],
    paddingHorizontal: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    // Reserved at 3px/transparent on every row so the keyboard-focus ring
    // below never shifts row width by appearing/disappearing.
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  rowKeyboardFocused: {
    borderLeftColor: theme.colors.primary,
  },
  rowHovered: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
  rowSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  cellCheckbox: {
    width: 36,
  },
  cellMenu: {
    width: 36,
  },
  alignCenter: {
    alignItems: 'center' as const,
  },
  cellDate: {
    width: 72,
  },
  cellDescription: {
    flex: 2,
    minWidth: 220,
    paddingRight: theme.spacing[2],
  },
  cellCategory: {
    flex: 1,
    minWidth: 150,
    paddingRight: theme.spacing[2],
  },
  cellAccount: {
    flex: 1,
    minWidth: 140,
    paddingRight: theme.spacing[2],
  },
  cellAmount: {
    width: 140,
  },
  homeEquivalentText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  alignEnd: {
    alignItems: 'flex-end' as const,
  },
  headerText: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.4,
  },
  descriptionText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  descriptionLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  descriptionTextShrink: {
    flexShrink: 1,
  },
  merchantText: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
    marginTop: 1,
  },
  categoryRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cellText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textPrimary,
  },
  cellTextMuted: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  sourceBadge: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    marginTop: 1,
  },
  amountText: {
    ...theme.textStyles.bodyLargeMedium,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[10],
  },
  emptyText: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textTertiary,
  },
});
