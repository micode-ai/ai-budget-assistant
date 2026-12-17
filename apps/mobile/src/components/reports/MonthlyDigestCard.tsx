import React from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { useCategoryStore } from '@/stores/categoryStore';
import { formatDigestPeriod } from '@/features/reports/reportDateRange';
import { formatCurrency } from '@budget/shared-utils';
import { categoryLabel } from '@/utils/entityLabel';
import { fontFamilies } from '@/theme/typography';
import type { ReportsState } from '@/hooks/useReports';

type Props = {
  digest: NonNullable<ReportsState['digest']>;
  currency: ReportsState['currency'];
};

export function MonthlyDigestCard({ digest, currency }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { getCategoryById } = useCategoryStore();
  const intlLocale = getIntlLocale();

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('reports.monthlyDigest')}</Text>
      <View style={styles.digestCard}>
        <Text style={styles.digestPeriod}>
          {formatDigestPeriod(digest.digest.periodLabel, intlLocale)}
        </Text>
        {/* Sits right under Generate, so it reads as that button's result
            unless it says otherwise. It is always the current month. */}
        <Text style={styles.digestNote}>{t('reports.monthlyDigestIndependent')}</Text>
        <View style={styles.digestMetrics}>
          <View style={styles.digestMetric}>
            <Text style={styles.digestMetricLabel}>{t('reports.income')}</Text>
            <Text style={[styles.digestMetricValue, { color: theme.colors.success }]}>
              {formatCurrency(digest.digest.totalIncome, currency)}
            </Text>
          </View>
          <View style={styles.digestMetric}>
            <Text style={styles.digestMetricLabel}>{t('reports.expenses')}</Text>
            <Text style={[styles.digestMetricValue, { color: theme.colors.danger }]}>
              {formatCurrency(digest.digest.totalExpenses, currency)}
            </Text>
          </View>
        </View>
        <View style={styles.digestSavings}>
          <Text style={styles.digestSavingsLabel}>{t('reports.savingsRate')}</Text>
          <Text
            style={[
              styles.digestSavingsValue,
              {
                color: digest.digest.savingsRate >= 0 ? theme.colors.success : theme.colors.danger,
              },
            ]}
          >
            {digest.digest.savingsRate.toFixed(1)}%
          </Text>
        </View>
        {digest.digest.topCategories.length > 0 && (
          <View style={styles.digestCategories}>
            <Text style={styles.digestCategoriesTitle}>{t('reports.topCategories')}</Text>
            {digest.digest.topCategories.slice(0, 3).map((cat, i) => {
              const localCat = cat.categoryId ? getCategoryById(cat.categoryId) : null;
              const displayName = localCat
                ? categoryLabel(localCat)
                : cat.name || t('common.uncategorized');
              return (
                <View key={i} style={styles.digestCategoryRow}>
                  <Text style={styles.digestCategoryName}>{displayName}</Text>
                  <Text style={styles.digestCategoryAmount}>
                    {formatCurrency(cat.amount, currency)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    marginBottom: theme.spacing[6],
  },
  sectionTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  digestCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    ...theme.shadows.sm,
  },
  digestPeriod: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  digestNote: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
    marginTop: theme.spacing[1],
    marginBottom: theme.spacing[4],
  },
  digestMetrics: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  digestMetric: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    alignItems: 'center' as const,
  },
  digestMetricLabel: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    marginBottom: theme.spacing[1],
  },
  digestMetricValue: {
    ...theme.textStyles.h3,
    fontFamily: fontFamilies.bold,
  },
  digestSavings: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  digestSavingsLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  digestSavingsValue: {
    ...theme.textStyles.h3,
    fontFamily: fontFamilies.bold,
  },
  digestCategories: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    paddingTop: theme.spacing[3],
  },
  digestCategoriesTitle: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
  },
  digestCategoryRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: theme.spacing[1.5],
  },
  digestCategoryName: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
  digestCategoryAmount: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
});
