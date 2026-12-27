import type { Theme } from '@/theme';

export const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  savedViewsHint: {
    marginHorizontal: theme.spacing[4],
    marginVertical: theme.spacing[2],
  },
  topHint: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  listContent: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[1.5],
    paddingBottom: 100,
    flexGrow: 1 as const,
  },
  separator: {
    height: theme.spacing[1.5],
  },
});
