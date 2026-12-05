import { Fragment } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { InteractiveDonutChart } from '@/components/interactive-charts';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { CategorySpending } from '@/features/analytics/useAnalytics';
import { drillView } from '@/features/analytics/categoryDrillView';
import { useDrillParent } from '@/features/analytics/useDrillParent';
import { CategoryDrillBreadcrumb } from './CategoryDrillBreadcrumb';
import { fontFamilies } from '@/theme/typography';
import { ContextHint } from '@/components/shared/ContextHint';
import { CategoryMergeSheet } from '@/components/settings/categories/CategoryMergeSheet';
import { useSimilarCategoriesHint } from '@/features/contextHints/useSimilarCategoriesHint';

interface Props {
  categorySpending: CategorySpending[];
  currency: string;
  /**
   * The screen draws anomaly-ALERT cards (the anomaly-alerts feature): silences the H4 hint (context
   * hints). Not QuickInsights' "vs 3-month average" list — that one does not silence.
   */
  anomalyVisible?: boolean;
}

const formatChartValue = (value: number) => {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return value.toFixed(0);
};

export function CategoryBreakdown({ categorySpending, currency, anomalyVisible }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { drillParentId, setDrillParentId } = useDrillParent(categorySpending);
  const { rows, parent } = drillView(categorySpending, drillParentId);
  const drill = (row: CategorySpending) => {
    if (row.children && row.children.length > 0) setDrillParentId(row.categoryId);
  };
  // H4: a caption under a look-alike pair, only when both of its rows are on screen.
  const similarHint = useSimilarCategoriesHint({
    slot: 'categoryBreakdown',
    rowIds: rows.map((r) => r.categoryId),
    anomalyVisible,
  });

  return (
    <>
      {/* Category Donut Chart */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('analytics.spendingByCategory')}</Text>

        {categorySpending.length === 0 ? (
          <View style={styles.emptyCategory}>
            <Ionicons name="pie-chart-outline" size={48} color={theme.colors.textDisabled} />
            <Text style={styles.emptyCategoryText}>{t('analytics.noData')}</Text>
            <Text style={styles.emptyCategorySubtext}>{t('analytics.addExpensesHint')}</Text>
          </View>
        ) : (
          <View style={styles.chartContainer}>
            {parent && (
              <CategoryDrillBreadcrumb parentName={parent.name} onBack={() => setDrillParentId(null)} />
            )}
            <InteractiveDonutChart
              key={parent?.categoryId ?? 'top'}
              data={rows.map((c) => ({
                label: c.name,
                value: c.amount,
                color: c.color,
                id: c.categoryId || undefined,
              }))}
              size={160}
              centerLabel={parent ? parent.name : undefined}
              onSectionPress={parent ? undefined : (_item, index) => drill(rows[index])}
              formatValue={formatChartValue}
              showLegend={true}
            />
          </View>
        )}
      </View>

      {/* Category List */}
      {categorySpending.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('analytics.categoryDetails')}</Text>
          {rows.map((category, index) => {
            const delta = category.vsAverage;
            const showChip = delta != null && Math.abs(delta) >= 5;
            const isAbove = delta != null && delta > 0;
            const drillable = !parent && !!category.children && category.children.length > 0;
            const Row = drillable ? TouchableOpacity : View;
            const hintHere = !!similarHint.view && !!category.categoryId && similarHint.view.anchorId === category.categoryId;
            return (
              <Fragment key={`${category.categoryId ?? 'none'}-${index}`}>
                <Row
                  style={styles.categoryItem}
                  {...(drillable ? { onPress: () => drill(category), accessibilityRole: 'button' as const } : {})}
                >
                  <View style={styles.categoryInfo}>
                    <View style={[styles.categoryDot, { backgroundColor: category.color }]} />
                    <Text style={styles.categoryName}>{category.name}</Text>
                    {drillable && <Text style={styles.chevron}>›</Text>}
                  </View>
                  <View style={styles.categoryValues}>
                    <Text style={styles.categoryAmount}>
                      {formatCurrency(category.amount, currency)}
                    </Text>
                    <Text style={styles.categoryPercent}>{category.percentage.toFixed(0)}%</Text>
                    {showChip && (
                      <View style={[
                        styles.vsAvgChip,
                        { backgroundColor: isAbove ? theme.colors.dangerLight : theme.colors.successLight },
                      ]}>
                        <Text style={[
                          styles.vsAvgChipText,
                          { color: isAbove ? theme.colors.danger : theme.colors.success },
                        ]}>
                          {isAbove ? '+' : ''}{Math.round(delta!)}%
                        </Text>
                      </View>
                    )}
                  </View>
                </Row>
                {hintHere && similarHint.view && (
                  <View style={styles.hint}>
                    <ContextHint
                      text={similarHint.view.text}
                      actionLabel={similarHint.view.actionLabel}
                      onAction={similarHint.view.onAction}
                      onDismiss={similarHint.view.onDismiss}
                    />
                  </View>
                )}
              </Fragment>
            );
          })}
        </View>
      )}
      <CategoryMergeSheet {...similarHint.mergeSheet} />
    </>
  );
}

const createStyles = (theme: Theme) => ({
  section: {
    marginBottom: theme.spacing[5],
  },
  sectionTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  emptyCategory: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[8],
    alignItems: 'center' as const,
  },
  emptyCategoryText: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[3],
  },
  emptyCategorySubtext: {
    ...theme.textStyles.bodyMedium,
    fontSize: 14,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
  },
  chartContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[5],
    ...theme.shadows.sm,
  },
  hint: {
    marginBottom: theme.spacing[2],
  },
  categoryItem: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[2],
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  categoryInfo: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: theme.borderRadius.sm,
  },
  categoryName: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
  },
  chevron: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textTertiary,
  },
  categoryValues: {
    alignItems: 'flex-end' as const,
  },
  categoryAmount: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
  },
  categoryPercent: {
    ...theme.textStyles.bodyMedium,
    fontSize: 14,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[0.5],
  },
  vsAvgChip: {
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
    marginTop: theme.spacing[1],
    alignSelf: 'flex-end' as const,
  },
  vsAvgChipText: {
    fontSize: 11,
    fontFamily: fontFamilies.semiBold,
    lineHeight: 14,
  },
});
