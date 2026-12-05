import type React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useStyles, type Theme } from '@/theme';
import type {
  CategorySpending,
  MerchantSpending,
  MemberSpending,
  TagSpending,
  ProjectSpending,
  IncomeCategorySpending,
} from '@/features/analytics/useAnalytics';
import { drillView } from '@/features/analytics/categoryDrillView';
import { useDrillParent } from '@/features/analytics/useDrillParent';
import { BreakdownCard, type BreakdownRow } from './BreakdownCard';
import { ChildrenAnalyticsCard } from '@/components/children/ChildrenAnalyticsCard';
import type { ChildMonthRow } from '@/features/children/useChildCosts';
import { VehiclesAnalyticsCard } from '@/components/vehicles/VehiclesAnalyticsCard';
import type { Pet, Vehicle } from '@budget/shared-types';
import { PetsAnalyticsCard } from '@/components/pets/PetsAnalyticsCard';
import { ContextHint } from '@/components/shared/ContextHint';
import { CategoryMergeSheet } from '@/components/settings/categories/CategoryMergeSheet';
import { useSimilarCategoriesHint } from '@/features/contextHints/useSimilarCategoriesHint';

function categoryToRows(categorySpending: CategorySpending[]): BreakdownRow[] {
  return categorySpending.map((c, index) => ({
    id: c.categoryId ?? `category-${index}`,
    name: c.name,
    amount: c.amount,
    percentage: c.percentage,
    color: c.color,
    delta: c.vsAverage,
    hasChildren: !!c.children && c.children.length > 0,
  }));
}

function merchantToRows(
  merchantSpending: MerchantSpending[],
  currency: string,
  t: (key: string, opts: Record<string, unknown>) => string,
): BreakdownRow[] {
  return merchantSpending.map((m) => ({
    id: m.merchant,
    name: m.merchant,
    amount: m.amount,
    percentage: m.percentage,
    color: m.color,
    caption: m.isOther
      ? undefined
      : t('analytics.merchantStats', { count: m.visits, avg: formatCurrency(m.averageTicket, currency) }),
  }));
}

function memberToRows(memberSpending: MemberSpending[]): BreakdownRow[] {
  return memberSpending.map((m) => ({
    id: m.userId ?? m.name,
    name: m.name,
    amount: m.amount,
    percentage: m.percentage,
    color: m.color,
  }));
}

function tagToRows(tagSpending: TagSpending[]): BreakdownRow[] {
  return tagSpending.map((ts) => ({
    id: ts.tagId,
    name: ts.name,
    amount: ts.amount,
    percentage: ts.percentage,
    color: ts.color,
  }));
}

function projectToRows(projectSpending: ProjectSpending[]): BreakdownRow[] {
  return projectSpending.map((ps) => ({
    id: ps.projectId,
    name: ps.name,
    amount: ps.amount,
    percentage: ps.percentage,
    color: ps.color,
    budget: ps.budget,
  }));
}

function incomeToRows(incomeByCategory: IncomeCategorySpending[]): BreakdownRow[] {
  return incomeByCategory.map((c, index) => ({
    id: c.categoryId ?? `income-${index}`,
    name: c.name,
    amount: c.amount,
    percentage: c.percentage,
    color: c.color,
    hasChildren: !!c.children && c.children.length > 0,
  }));
}

export interface BreakdownGridProps {
  isWideGrid: boolean;
  currency: string;
  categorySpending: CategorySpending[];
  merchantSpending: MerchantSpending[];
  memberSpending: MemberSpending[];
  tagSpending: TagSpending[];
  projectSpending: ProjectSpending[];
  incomeByCategory: IncomeCategorySpending[];
  /** Non-archived children with this month's total; the "Children" tile shows only when non-empty. */
  childRows?: ChildMonthRow[];
  /** The children's totals' currency (the display currency, not the Analytics filter). */
  childCurrency?: string;
  /** The account's vehicles; the "Vehicles" tile (ABA-806) shows only when non-empty. */
  vehicles?: Vehicle[];
  /** The account's pets; the "Pets" tile (ABA-831) shows only when non-empty. */
  pets?: Pet[];
}

/**
 * Two row-groups, each its own `flexWrap` container (kept separate rather
 * than one 5-item wrap so Category's row never silently absorbs a stray
 * secondary tile when Merchant happens to be absent — see the task report
 * for the reasoning). At >=1440 (`isWideGrid`): row A is Category (2 of 3
 * tracks, never collapses, full list) + Merchant (1 of 3, conditional); row B
 * is Tag/Project/Income (each 1 of 3, conditional). Below 1440: Category
 * takes its own row alone at full width, and Merchant joins Tag/Project/
 * Income as a "secondaries" group that pairs two-per-row instead of three —
 * this is the one thing that genuinely reflows between the two width bands
 * (design's "What changes at 1024-1439"). `flexShrink: 1` on every tile
 * wrapper is deliberate: React Native's `View` defaults `flexShrink` to 0
 * (unlike the web default of 1), so without it a `gap`-bearing row whose
 * percentage-based tracks sum to 100% would overflow its container instead
 * of yielding the gap's width back.
 */
export function BreakdownGrid({
  isWideGrid,
  currency,
  categorySpending,
  merchantSpending,
  memberSpending,
  tagSpending,
  projectSpending,
  incomeByCategory,
  childRows = [],
  childCurrency,
  vehicles = [],
  pets = [],
}: BreakdownGridProps) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);

  const expenseDrill = useDrillParent(categorySpending);
  const incomeDrill = useDrillParent(incomeByCategory);
  const expenseView = drillView(categorySpending, expenseDrill.drillParentId);
  const incomeView = drillView(incomeByCategory, incomeDrill.drillParentId);
  const expenseCardRows = categoryToRows(expenseView.rows);
  const incomeCardRows = incomeToRows(incomeView.rows);

  // H4: a caption under a look-alike pair in the Category tile, only when both rows are on screen.
  const similarHint = useSimilarCategoriesHint({
    slot: 'categoryBreakdown',
    rowIds: expenseView.rows.map((r) => r.categoryId),
  });
  const similarHintView = similarHint.view;
  const categoryAfterRow =
    similarHintView && similarHintView.anchorId
      ? {
          rowId: similarHintView.anchorId,
          node: (
            <ContextHint
              variant="inline"
              text={similarHintView.text}
              actionLabel={similarHintView.actionLabel}
              onAction={similarHintView.onAction}
              onDismiss={similarHintView.onDismiss}
            />
          ),
        }
      : undefined;

  const hasMerchant = merchantSpending.length > 0;
  const showMerchantInRowA = isWideGrid && hasMerchant;

  // At the narrow band Merchant moves down to join the secondaries group;
  // at the wide band it stays with Category in row A above.
  const secondaries: {
    key: string;
    title: string;
    rows: BreakdownRow[];
    onRowPress?: (row: BreakdownRow) => void;
    drill?: { parentName: string; onBack: () => void };
    /** Drill level the card shows; keys the card so donut focus and "Show all"
     *  reset on drill in/out instead of carrying a stale slice. */
    drillKey?: string | null;
    /** A tile that is not a donut card (the Children list). */
    render?: () => React.ReactNode;
  }[] = [
    ...(!isWideGrid && hasMerchant ? [{ key: 'merchant', title: t('analytics.byMerchant'), rows: merchantToRows(merchantSpending, currency, t) }] : []),
    ...(memberSpending.length > 0 ? [{ key: 'member', title: t('analytics.byMember'), rows: memberToRows(memberSpending) }] : []),
    ...(tagSpending.length > 0 ? [{ key: 'tag', title: t('analytics.byTag'), rows: tagToRows(tagSpending) }] : []),
    ...(projectSpending.length > 0 ? [{ key: 'project', title: t('analytics.byProject'), rows: projectToRows(projectSpending) }] : []),
    ...(incomeByCategory.length > 0 ? [{ key: 'income', title: t('analytics.byIncomeCategory'), rows: incomeCardRows,
      onRowPress: (row: BreakdownRow) => incomeDrill.setDrillParentId(row.id),
      drill: incomeView.parent ? { parentName: incomeView.parent.name, onBack: () => incomeDrill.setDrillParentId(null) } : undefined,
      drillKey: incomeView.parent?.categoryId ?? null,
    }] : []),
    // A list, not a donut: no share-of-total column, which would invite comparing children.
    ...(childRows.length > 0 ? [{ key: 'children', title: t('childCosts.analyticsTitle'), rows: [],
      render: () => <ChildrenAnalyticsCard rows={childRows} currency={childCurrency ?? currency} variant="card" />,
    }] : []),
    ...(vehicles.length > 0 ? [{ key: 'vehicles', title: t('vehicles.analyticsTitle'), rows: [],
      render: () => <VehiclesAnalyticsCard vehicles={vehicles} variant="card" />,
    }] : []),
    ...(pets.length > 0 ? [{ key: 'pets', title: t('pets.analyticsTitle'), rows: [],
      render: () => <PetsAnalyticsCard pets={pets} variant="card" />,
    }] : []),
  ];

  const secondaryBasis = isWideGrid ? '33%' : '50%';

  return (
    <View style={styles.breakdownGrid}>
      <View style={styles.breakdownRow}>
        <View style={[styles.breakdownTile, { flexBasis: isWideGrid ? '66%' : '100%', flexGrow: 1, flexShrink: 1, minWidth: 0 }]}>
          <BreakdownCard key={expenseView.parent?.categoryId ?? 'top'} title={t('analytics.spendingByCategory')} rows={expenseCardRows}
            currency={currency}
            size="primary"
            onRowPress={(row) => expenseDrill.setDrillParentId(row.id)}
            drill={expenseView.parent ? { parentName: expenseView.parent.name, onBack: () => expenseDrill.setDrillParentId(null) } : undefined}
            afterRow={categoryAfterRow}
          />
          <CategoryMergeSheet {...similarHint.mergeSheet} />
        </View>
        {showMerchantInRowA && (
          <View style={[styles.breakdownTile, { flexBasis: '33%', flexGrow: 1, flexShrink: 1, minWidth: 0 }]}>
            <BreakdownCard title={t('analytics.byMerchant')} rows={merchantToRows(merchantSpending, currency, t)} currency={currency} size="secondary" />
          </View>
        )}
      </View>

      {secondaries.length > 0 && (
        <View style={styles.breakdownRow}>
          {secondaries.map((s) => (
            <View key={s.key} style={[styles.breakdownTile, { flexBasis: secondaryBasis, flexGrow: 1, flexShrink: 1, minWidth: 0 }]}>
              {s.render ? s.render() : (
                <BreakdownCard key={s.drillKey ?? 'top'} title={s.title} rows={s.rows} currency={currency} size="secondary" onRowPress={s.onRowPress} drill={s.drill} />
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  breakdownGrid: {
    gap: theme.spacing[4],
  },
  breakdownRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[4],
  },
  breakdownTile: {
    // flexBasis/flexGrow/flexShrink come from the caller (regime-dependent) —
    // this only carries what's common to every tile in the grid.
  },
});
