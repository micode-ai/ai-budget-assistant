import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentPayment } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import { useAccountStore } from '@/stores/accountStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useInstallmentActions } from '@/features/installments/useInstallmentPlans';
import {
  formatPlanDate,
  isPaymentOverdue,
  isPayoffAnchor,
  paidCount,
  paidRatio,
  paymentUndoKind,
} from '@/features/installments/installmentDisplay';
import { getIntlLocale } from '@/i18n';
import { toDateInputValue } from '@/utils/dateInput';
import { planTitle, serviceLabelKey } from '@/features/installments/servicePlan';
import { InstallmentPlanEditForm } from './InstallmentPlanEditForm';
import { PlanMatchesCard } from './PlanMatchesCard';
import { InstallmentPayoffForm } from './InstallmentPayoffForm';

interface Props {
  planId: string;
  /** Called after the plan was cancelled (the desktop dialog stays open to show it). */
  onCancelled?: () => void;
}

/**
 * One instalment plan: totals, progress, the full schedule, and its writes —
 * "Pay next instalment" (books one expense on the server), "Pay off the rest"
 * (in place), undo / reopen on a paid payment, "Edit plan" (in place) and "Cancel plan". Hosted by the phone
 * route and the desktop dialog. A viewer sees everything and no button.
 */
export function InstallmentPlanDetail({ planId, onCancelled }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const plan = useInstallmentStore((s) => s.plans.find((p) => p.id === planId) ?? null);
  const fetchPlan = useInstallmentStore((s) => s.fetchPlan);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [editing, setEditing] = useState(false);
  const [payingOff, setPayingOff] = useState(false);

  const load = useCallback(async () => {
    setLoadState('loading');
    try {
      await fetchPlan(planId);
      setLoadState('ready');
    } catch (e) {
      console.warn('[installments] plan load failed', e);
      setLoadState('error');
    }
  }, [fetchPlan, planId]);

  // Again once the account is known: on a cold start the first answer is dropped as another account's.
  useEffect(() => {
    void load();
  }, [load, accountId]);

  const { next, busy, confirmPay, confirmCancel, confirmUndo } = useInstallmentActions(plan, onCancelled);

  if (!plan) {
    if (loadState === 'error') {
      return (
        <EmptyState
          icon="cloud-offline-outline"
          title={t('installments.planLoadError')}
          action={{ label: t('installments.retry'), onPress: () => void load() }}
          style={styles.centered}
        />
      );
    }
    return (
      <View style={styles.content}>
        <Skeleton height={24} width="50%" />
        <Skeleton height={8} style={styles.gap} />
        <Skeleton height={48} style={styles.gap} />
        <Skeleton height={48} style={styles.gap} />
      </View>
    );
  }

  const today = toDateInputValue(new Date());
  const active = plan.status === 'active';

  if (editing && canEdit && plan.status !== 'cancelled') {
    return <InstallmentPlanEditForm plan={plan} onDone={() => setEditing(false)} />;
  }

  if (payingOff && canEdit && active && next) {
    return <InstallmentPayoffForm plan={plan} onDone={() => setPayingOff(false)} />;
  }

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Text style={styles.name}>{planTitle(plan.name, plan.service, t)}</Text>
          <View style={[styles.badge, !active && styles.badgeMuted]}>
            <Text style={[styles.badgeText, !active && styles.badgeTextMuted]}>
              {t(`installments.status.${plan.status}`)}
            </Text>
          </View>
        </View>
        {plan.service ? (
          <Text style={styles.meta}>
            {[t(serviceLabelKey(plan.service)), plan.propertyLabel].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
        <View style={styles.figures}>
          <Figure label={t('installments.total')} value={formatCurrency(plan.totalAmount, plan.currencyCode)} />
          <Figure
            label={t('installments.left')}
            value={formatCurrency(plan.remainingAmount, plan.currencyCode)}
          />
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(paidRatio(plan) * 100)}%` }]} />
        </View>
        <Text style={styles.meta}>
          {t('installments.paidOf', { paid: paidCount(plan), total: plan.paymentCount })}
        </Text>
        {active && next ? (
          <Text style={[styles.meta, isPaymentOverdue(next, today) && styles.overdue]}>
            {t('installments.next', {
              amount: formatCurrency(next.amount, plan.currencyCode),
              date: formatPlanDate(next.dueDate, locale),
            })}
          </Text>
        ) : null}

        {canEdit && plan.status !== 'cancelled' ? (
          <View style={styles.actions}>
            {next ? (
              <Button
                label={t(plan.service ? 'servicePlans.payNext' : 'installments.payNext')}
                onPress={() => void confirmPay()}
                loading={busy === 'pay'}
                disabled={busy !== null}
                icon="checkmark-circle-outline"
              />
            ) : null}
            {active && next && !plan.service ? (
              <Button
                label={t('installments.payoff.button')}
                onPress={() => setPayingOff(true)}
                variant="ghost"
                disabled={busy !== null}
                icon="checkmark-done-outline"
              />
            ) : null}
            <Button
              label={t('installments.editPlan')}
              onPress={() => setEditing(true)}
              variant="ghost"
              disabled={busy !== null}
              icon="create-outline"
            />
            {active ? (
              <Button
                label={t(plan.service ? 'servicePlans.cancelPlan' : 'installments.cancelPlan')}
                onPress={confirmCancel}
                variant="ghost"
                loading={busy === 'cancel'}
                disabled={busy !== null}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {canEdit && plan.service && plan.status !== 'cancelled' ? <PlanMatchesCard plan={plan} /> : null}

      <Text style={styles.sectionTitle}>{t('installments.schedule')}</Text>
      <View style={styles.card}>
        {plan.payments.map((p, i) => (
          <PaymentRow
            key={p.id}
            payment={p}
            currencyCode={plan.currencyCode}
            locale={locale}
            today={today}
            divided={i > 0}
            undoKind={canEdit ? paymentUndoKind(plan, p) : null}
            payoffAmount={isPayoffAnchor(plan, p) ? (p.payoffAmount ?? null) : null}
            busy={busy !== null}
            onUndo={() => confirmUndo(p)}
          />
        ))}
      </View>
      {loadState === 'error' ? <Text style={styles.stale}>{t('installments.planLoadError')}</Text> : null}
      <View style={{ height: theme.spacing[6] }} />
    </ScrollView>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={styles.figureValue}>{value}</Text>
    </View>
  );
}

function PaymentRow({
  payment,
  currencyCode,
  locale,
  today,
  divided,
  undoKind,
  payoffAmount,
  busy,
  onUndo,
}: {
  payment: InstallmentPayment;
  currencyCode: string;
  locale: string;
  today: string;
  divided: boolean;
  undoKind: 'undo' | 'reopen' | null;
  /** Set on the one row that stands for an early payoff. */
  payoffAmount: number | null;
  busy: boolean;
  onUndo: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const overdue = isPaymentOverdue(payment, today);
  const icon =
    payment.status === 'paid' ? 'checkmark-circle' : payment.status === 'skipped' ? 'remove-circle-outline' : 'ellipse-outline';
  const iconColor =
    payment.status === 'paid' ? theme.colors.success : overdue ? theme.colors.danger : theme.colors.textTertiary;
  return (
    <View style={[styles.paymentRow, divided && styles.divided]}>
      <Ionicons name={icon} size={20} color={iconColor} />
      <View style={styles.paymentText}>
        <Text style={styles.paymentTitle}>
          {payment.seq}. {formatPlanDate(payment.dueDate, locale)}
        </Text>
        <Text style={[styles.meta, overdue && styles.overdue]}>
          {overdue ? t('installments.overdue') : t(`installments.paymentStatus.${payment.status}`)}
        </Text>
        {payoffAmount !== null ? (
          <Text style={styles.meta}>
            {t('installments.payoff.rowNote', { amount: formatCurrency(payoffAmount, currencyCode) })}
          </Text>
        ) : null}
        {payment.expenseState === 'deleted' ? (
          <Text style={[styles.meta, styles.overdue]}>{t('installments.expenseDeleted')}</Text>
        ) : null}
      </View>
      <Text style={[styles.paymentAmount, payment.status === 'skipped' && styles.struck]}>
        {formatCurrency(payment.amount, currencyCode)}
      </Text>
      {undoKind ? (
        <Button
          label={t(undoKind === 'reopen' ? 'installments.reopen' : 'installments.undo')}
          onPress={onUndo}
          variant="ghost"
          size="sm"
          disabled={busy}
        />
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  flex: { flex: 1 },
  content: { padding: theme.spacing[4] },
  centered: { paddingTop: theme.spacing[12], paddingHorizontal: theme.spacing[6] },
  gap: { marginTop: theme.spacing[3] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  name: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.primaryLight,
  },
  badgeMuted: { backgroundColor: theme.colors.surfaceSecondary },
  badgeText: {
    ...theme.textStyles.caption,
    color: theme.colors.textPrimary,
  },
  badgeTextMuted: { color: theme.colors.textSecondary },
  figures: {
    flexDirection: 'row' as const,
    gap: theme.spacing[4],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[3],
  },
  figure: { flex: 1 },
  figureLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  figureValue: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.progressTrack,
    overflow: 'hidden' as const,
  },
  fill: { height: 8, borderRadius: 4, backgroundColor: theme.colors.primary },
  meta: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
  },
  overdue: { color: theme.colors.danger },
  actions: { marginTop: theme.spacing[4], gap: theme.spacing[2] },
  sectionTitle: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[5],
    marginBottom: theme.spacing[2],
  },
  paymentRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  divided: { borderTopWidth: 1, borderTopColor: theme.colors.divider },
  paymentText: { flex: 1 },
  paymentTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  paymentAmount: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  struck: { textDecorationLine: 'line-through' as const, color: theme.colors.textTertiary },
  stale: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
    marginTop: theme.spacing[3],
  },
});
