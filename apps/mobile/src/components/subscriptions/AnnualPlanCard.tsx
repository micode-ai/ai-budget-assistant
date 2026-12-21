import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { UserSubscription } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';
import { compareAnnual } from '@/features/subscriptions/annualComparison';
import { annualHintKey, useAnnualHintStore } from '@/stores/annualHintStore';
import { useAccountStore } from '@/stores/accountStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';

interface Props {
  sub: UserSubscription;
  canEdit: boolean;
  /** Opens the cancel/manage guide so the user can find where to change the plan. */
  onOpenGuide: () => void;
}

/** Annual-plan hint for a monthly subscription. Device-side: the price never reaches the API. */
export function AnnualPlanCard({ sub, canEdit, onOpenGuide }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const accountId = useAccountStore((s) => s.currentAccountId) ?? '';
  const stored = useAnnualHintStore((s) => s.prices[annualHintKey(accountId, sub.id)]);
  const setPrice = useAnnualHintStore((s) => s.setPrice);
  const updateSubscription = useUserSubscriptionStore((s) => s.updateSubscription);
  const [text, setText] = useState(stored ? String(stored) : '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setText(stored ? String(stored) : '');
  }, [stored]);

  if (sub.billingCycle !== 'monthly' || !sub.isActive) return null;

  const parsed = parseFloat(text.replace(',', '.'));
  const price = Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  const cmp = price ? compareAnnual(sub.amount, price) : null;
  const money = (n: number) => formatCurrency(n, sub.currencyCode as any);

  const commit = () => {
    if (!accountId) return;
    setPrice(accountId, sub.id, price);
  };

  const doSwitch = async () => {
    if (!price) return;
    setBusy(true);
    try {
      await updateSubscription(sub.id, { billingCycle: 'yearly', amount: price });
      setPrice(accountId, sub.id, null);
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  };

  const confirmSwitch = () =>
    showAlert(t('subscriptionManager.annual.switchTitle'), t('subscriptionManager.annual.switchMessage', { price: money(price ?? 0) }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('subscriptionManager.annual.switch'), onPress: doSwitch },
    ]);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('subscriptionManager.annual.title')}</Text>
      <Text style={styles.hint}>{t('subscriptionManager.annual.hint')}</Text>
      <TextInput
        style={[styles.input, !canEdit && styles.disabled]}
        value={text}
        onChangeText={setText}
        onBlur={commit}
        keyboardType="decimal-pad"
        editable={canEdit}
        placeholder={`${t('subscriptionManager.annual.placeholder')} (${sub.currencyCode})`}
        placeholderTextColor={theme.colors.textTertiary}
        accessibilityLabel={t('subscriptionManager.annual.title')}
      />
      {cmp && (
        <View style={styles.rows}>
          <Row styles={styles} label={t('subscriptionManager.annual.monthlyPlanYear')} value={money(cmp.yearlyCostMonthly)} />
          <Row styles={styles} label={t('subscriptionManager.annual.annualPlan')} value={money(cmp.annualPrice)} />
          {cmp.worthSwitching ? (
            <>
              <Row
                styles={styles}
                label={t('subscriptionManager.annual.saving')}
                value={`${money(cmp.saving)} (${cmp.savingPercent}%)`}
                strong
              />
              <Text style={styles.hint}>{t('subscriptionManager.annual.breakEven', { count: cmp.breakEvenMonths ?? 0 })}</Text>
            </>
          ) : (
            <Text style={styles.warn}>{t('subscriptionManager.annual.noSaving')}</Text>
          )}
        </View>
      )}
      {cmp?.worthSwitching && canEdit && (
        <TouchableOpacity style={[styles.button, busy && styles.disabled]} onPress={confirmSwitch} disabled={busy}>
          <Text style={styles.buttonText}>{t('subscriptionManager.annual.switch')}</Text>
        </TouchableOpacity>
      )}
      {cmp?.worthSwitching && (
        <TouchableOpacity onPress={onOpenGuide} activeOpacity={0.7}>
          <Text style={styles.link}>{t('subscriptionManager.annual.findWhere')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Row({ styles, label, value, strong }: { styles: ReturnType<typeof createStyles>; label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={strong ? styles.rowStrong : styles.rowValue}>{value}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    gap: theme.spacing[2],
    padding: theme.spacing[4],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  title: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  warn: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  input: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
  disabled: { opacity: 0.6 },
  rows: { gap: theme.spacing[1] },
  row: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing[2] },
  rowLabel: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flex: 1 },
  rowValue: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  rowStrong: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary },
  button: {
    alignItems: 'center' as const,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing[3],
  },
  buttonText: { ...theme.textStyles.button, color: theme.colors.textInverse },
  link: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary, textAlign: 'center' as const },
});
