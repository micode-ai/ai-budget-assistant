import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { AnalyticsSummary, PeriodComparison, TimeRange } from '@/features/analytics/useAnalytics';
import { fontFamilies } from '@/theme/typography';

interface Props {
  summary: AnalyticsSummary;
  periodComparison: PeriodComparison;
  selectedRange: TimeRange;
  currency: string;
  onPress: () => void;
}

export function SummaryCards({ summary, periodComparison, selectedRange, currency, onPress }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const trend = (up: boolean) => (up ? theme.colors.danger : theme.colors.success);
  const periodUp = periodComparison.changePercent > 0;
  const averageUp = summary.vsAverage > 0;
  const period = t(`analytics.${selectedRange}`);
  const partial = periodComparison.isPartial;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityHint={t('analytics.viewExpenses')}
    >
      <View style={styles.figures}>
        <View style={styles.figureMain}>
          <Text style={styles.label} numberOfLines={1}>{t('analytics.totalSpent')}</Text>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(summary.totalSpent, currency)}
          </Text>
        </View>
        <View style={styles.figureSide}>
          <Text style={styles.label} numberOfLines={2}>{t('analytics.avgPerDay')}</Text>
          <Text style={styles.sideValue} numberOfLines={1} adjustsFontSizeToFit>
            {formatCurrency(summary.averagePerDay, currency)}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={16}
          color={theme.colors.textTertiary}
          accessible={false}
          style={styles.chevron}
        />
      </View>

      {/* Full width under both figures: in a half-width card these sentences wrapped to three lines each. */}
      {periodComparison.previousTotal > 0 ? (
        <View style={styles.statsRow}>
          <Ionicons name={periodUp ? 'arrow-up' : 'arrow-down'} size={14} color={trend(periodUp)} />
          <Text style={[styles.trendText, { color: trend(periodUp) }]}>
            {Math.abs(periodComparison.changePercent).toFixed(0)}%{' '}
            {periodUp
              ? t(partial ? 'analytics.periodUpToDate' : 'analytics.periodUp', { period })
              : t(partial ? 'analytics.periodDownToDate' : 'analytics.periodDown', { period })}
          </Text>
        </View>
      ) : (
        <View style={styles.statsRow}>
          <Ionicons name="receipt-outline" size={14} color={theme.colors.textTertiary} />
          <Text style={styles.statsText}>{summary.transactionCount} {t('analytics.transactions')}</Text>
        </View>
      )}
      {summary.vsAverage !== 0 && (
        <View style={styles.statsRow}>
          <Ionicons name={averageUp ? 'trending-up' : 'trending-down'} size={14} color={trend(averageUp)} />
          <Text style={[styles.trendText, { color: trend(averageUp) }]}>
            {averageUp
              ? t(partial ? 'analytics.vsAvgUpToDate' : 'analytics.vsAvgUp', { pct: Math.abs(summary.vsAverage).toFixed(0) })
              : t(partial ? 'analytics.vsAvgDownToDate' : 'analytics.vsAvgDown', { pct: Math.abs(summary.vsAverage).toFixed(0) })}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[5],
    ...theme.shadows.sm,
  },
  figures: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[2],
  },
  chevron: {
    alignSelf: 'center' as const,
  },
  figureMain: {
    flex: 3,
    minWidth: 0,
  },
  figureSide: {
    flex: 2,
    minWidth: 0,
  },
  label: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[1],
  },
  value: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
  },
  sideValue: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  statsRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    marginTop: theme.spacing[1],
  },
  statsText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  trendText: {
    ...theme.textStyles.caption,
    fontFamily: fontFamilies.semiBold,
    flexShrink: 1,
  },
});
