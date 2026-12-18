import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { MonthMoversAnalytics } from '@/features/analytics/useMonthMovers';
import type { Mover } from '@/features/analytics/monthMovers';
import { useCategoryStore } from '@/stores/categoryStore';
import { getCategoryDisplayName } from '@/utils/categoryDisplayName';
import { categoryLabel } from '@/utils/entityLabel';
import { fontFamilies } from '@/theme/typography';

interface Props {
  data: MonthMoversAnalytics;
  currency: string;
}

/**
 * "What changed": the categories that moved most against the previous month
 * (or the same days of it while the month is in progress). Deterministic —
 * no model involved. Shared by phone and desktop.
 */
export function MonthMoversCard({ data, currency }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const categories = useCategoryStore((s) => s.categories);

  const renderRow = (m: Mover, color: string) => {
    const category = m.categoryId
      ? categories.find((c) => c.id === m.categoryId) || categories.find((c) => c.name === m.categoryId)
      : undefined;
    const name = category ? getCategoryDisplayName(category, t) : categoryLabel(category);
    return (
      <View key={m.categoryId ?? 'uncategorized'} style={styles.row}>
        <View style={styles.nameBlock}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.share}>{t('analytics.moversShare', { pct: Math.round(m.share * 100) })}</Text>
        </View>
        <Text style={[styles.delta, { color }]}>
          {m.delta > 0 ? '+' : '−'}
          {formatCurrency(Math.abs(m.delta), currency)}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('analytics.moversTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.subtitle}>
          {data.partial ? t('analytics.moversSubtitlePartial') : t('analytics.moversSubtitle')}
        </Text>
        {data.increases.length > 0 && (
          <>
            <Text style={styles.groupLabel}>{t('analytics.moversUp')}</Text>
            {data.increases.map((m) => renderRow(m, theme.colors.danger))}
          </>
        )}
        {data.decreases.length > 0 && (
          <>
            <Text style={styles.groupLabel}>{t('analytics.moversDown')}</Text>
            {data.decreases.map((m) => renderRow(m, theme.colors.success))}
          </>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: { marginBottom: theme.spacing[5] },
  sectionTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[3] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  subtitle: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  groupLabel: {
    ...theme.textStyles.bodySm,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[3],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingTop: theme.spacing[2],
  },
  nameBlock: { flex: 1, minWidth: 0 },
  name: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  share: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  delta: {
    ...theme.textStyles.bodyMedium,
    fontFamily: fontFamilies.bold,
    fontVariant: ['tabular-nums' as const],
  },
});
