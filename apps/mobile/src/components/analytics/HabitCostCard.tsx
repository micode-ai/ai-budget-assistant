import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useStyles, type Theme } from '@/theme';
import type { Habit } from '@/features/analytics/habitCost';

interface Props {
  habits: Habit[];
  currency: string;
}

const MAX_ROWS = 5;

/** Neutral, never judgmental: figures are projections "at this pace". */
export function HabitCostCard({ habits, currency }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  if (habits.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('analytics.habitTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.subtitle}>{t('analytics.habitSubtitle')}</Text>
        {habits.slice(0, MAX_ROWS).map((h) => (
          <View key={h.merchant} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.name}>{h.merchant}</Text>
              <Text style={styles.stats}>
                {t('analytics.habitStats', { count: h.visits, avg: formatCurrency(h.averageTicket, currency) })}
              </Text>
            </View>
            <View style={styles.rowValues}>
              <Text style={styles.monthly}>{t('analytics.habitMonthly', { amount: formatCurrency(h.monthly, currency) })}</Text>
              <Text style={styles.yearly}>{t('analytics.habitYearly', { amount: formatCurrency(h.yearly, currency) })}</Text>
            </View>
          </View>
        ))}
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
  subtitle: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[3] },
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  rowText: { flex: 1, marginRight: theme.spacing[2] },
  name: { ...theme.textStyles.bodyLarge, color: theme.colors.textPrimary },
  stats: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: theme.spacing[0.5] },
  rowValues: { alignItems: 'flex-end' as const, flexShrink: 1 },
  monthly: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  yearly: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginTop: theme.spacing[0.5], textAlign: 'right' as const },
});
