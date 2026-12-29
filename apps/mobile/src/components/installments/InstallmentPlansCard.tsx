import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import type { InstallmentPlansData, PlanScope } from '@/features/installments/useInstallmentPlans';
import { InstallmentPlanRow } from './InstallmentPlanRow';

interface Props {
  data: InstallmentPlansData;
  onOpenPlan: (plan: InstallmentPlan) => void;
  onAdd: () => void;
  scope?: PlanScope;
  /** Desktop web lays the rows out as a two-column grid; the phone stacks them. */
  layout: 'phone' | 'desktop';
}

/**
 * The plans card: "Instalment plans" on the Debts screen (ABA-914), "Payment plans" on Utilities. One definition for
 * both layouts — only the row arrangement differs — so the phone JSX is never
 * copied into a desktop file.
 */
export function InstallmentPlansCard({ data, onOpenPlan, onAdd, layout, scope = 'purchases' }: Props) {
  const { t } = useTranslation();
  const copy = scope === 'services' ? 'servicePlans' : 'installments';
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showFinished, setShowFinished] = useState(false);
  const { active, finished, status, committed, canEdit, retry } = data;
  const desktop = layout === 'desktop';
  const loaded = status === 'ready';
  const committedLine =
    committed && committed.length > 0
      ? committed.map((c) => formatCurrency(c.amount, c.currencyCode)).join(' · ')
      : null;

  const renderRows = (plans: InstallmentPlan[]) => (
    <View style={desktop ? styles.grid : undefined}>
      {plans.map((plan, i) => (
        <InstallmentPlanRow
          key={plan.id}
          plan={plan}
          onPress={onOpenPlan}
          style={desktop ? styles.gridCell : i > 0 ? styles.divided : undefined}
        />
      ))}
    </View>
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{t(`${copy}.title`)}</Text>
          {loaded && committedLine ? (
            <Text style={styles.committed}>{t('installments.committed', { amounts: committedLine })}</Text>
          ) : null}
        </View>
        {canEdit && loaded && active.length + finished.length > 0 ? (
          <Button label={t(`${copy}.add`)} onPress={onAdd} size="sm" variant="secondary" icon="add" />
        ) : null}
      </View>

      {status === 'idle' || status === 'loading' ? (
        <View style={styles.skeletons}>
          <Skeleton height={16} width="60%" />
          <Skeleton height={6} />
          <Skeleton height={12} width="40%" />
        </View>
      ) : status === 'error' ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{t(`${copy}.loadError`)}</Text>
          <Button label={t('installments.retry')} onPress={() => void retry()} size="sm" variant="secondary" icon="refresh" />
        </View>
      ) : active.length + finished.length === 0 ? (
        <EmptyState
          icon={scope === 'services' ? 'calendar-outline' : 'card-outline'}
          title={t(`${copy}.empty`)}
          body={t(`${copy}.emptyHint`)}
          action={canEdit ? { label: t(`${copy}.add`), onPress: onAdd } : undefined}
          style={styles.empty}
        />
      ) : (
        <>
          {active.length > 0 ? renderRows(active) : (
            <Text style={styles.noneActive}>{t(`${copy}.noneActive`)}</Text>
          )}
          {finished.length > 0 ? (
            <>
              <TouchableOpacity
                onPress={() => setShowFinished((v) => !v)}
                style={styles.finishedToggle}
                accessibilityRole="button"
              >
                <Text style={[styles.finishedToggleText, { color: theme.colors.textLink }]}>
                  {showFinished
                    ? t('installments.hideFinished')
                    : t('installments.showFinished', { count: finished.length })}
                </Text>
              </TouchableOpacity>
              {showFinished ? renderRows(finished) : null}
            </>
          ) : null}
        </>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[2],
  },
  headerText: { flex: 1 },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  committed: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[1],
  },
  skeletons: { gap: theme.spacing[2], paddingVertical: theme.spacing[3] },
  errorBox: {
    alignItems: 'flex-start' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
  },
  errorText: {
    ...theme.textStyles.body,
    color: theme.colors.danger,
  },
  empty: { paddingVertical: theme.spacing[4] },
  noneActive: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    paddingVertical: theme.spacing[2],
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  grid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[3],
  },
  gridCell: {
    flexBasis: '48%' as const,
    flexGrow: 1,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
  },
  finishedToggle: { paddingVertical: theme.spacing[2] },
  finishedToggleText: {
    ...theme.textStyles.bodySmMedium,
  },
});
