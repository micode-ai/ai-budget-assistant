import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { showAlert } from '@/utils/alert';
import { toDateInputValue } from '@/utils/dateInput';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useEmergencyRunway } from '@/features/insights/useEmergencyRunway';
import { useGoalStore } from '@/stores/goalStore';
import { useAccountStore } from '@/stores/accountStore';

/**
 * Emergency-fund runway (ABA-880): a home widget and the card atop the Goals
 * screen. Tap expands the breakdown; the buttons create an emergency-fund goal
 * for 3 or 6 months of typical spending. Always framed as an estimate.
 */
export function EmergencyRunwayCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { data, currency } = useEmergencyRunway();
  const createGoal = useGoalStore((s) => s.createGoal);
  const canEdit = useAccountStore((s) => s.canEdit());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!data) return null;

  const create = async (months: 3 | 6) => {
    if (busy || data.avgMonthlySpend <= 0) return;
    setBusy(true);
    try {
      const deadline = new Date();
      deadline.setFullYear(deadline.getFullYear() + 1);
      await createGoal({
        name: t('emergencyRunway.goalName', { n: months }),
        targetAmount: months === 3 ? data.target3 : data.target6,
        currencyCode: currency,
        deadline: toDateInputValue(deadline),
      });
      showAlert(t('emergencyRunway.goalCreated'));
    } catch {
      showAlert(t('emergencyRunway.goalFailed'));
    } finally {
      setBusy(false);
    }
  };

  const hasRunway = data.runwayMonths !== null;

  return (
    <View style={styles.card}>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setOpen((v) => !v)} accessibilityRole="button">
        <View style={styles.titleRow}>
          <Ionicons name="umbrella-outline" size={18} color={theme.colors.primary} />
          <Text style={styles.title}>{t('emergencyRunway.title')}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.textTertiary} style={styles.chevron} />
        </View>
        {hasRunway ? (
          <Text style={styles.value}>{t('emergencyRunway.headline', { months: data.runwayMonths?.toLocaleString(getIntlLocale(), { maximumFractionDigits: 1 }) })}</Text>
        ) : (
          <Text style={styles.hint}>{t('emergencyRunway.noData')}</Text>
        )}
        {hasRunway && <Text style={styles.hint}>{t(`emergencyRunway.status.${data.status}`)}</Text>}
      </TouchableOpacity>
      {open && (
        <View style={styles.details}>
          <Row styles={styles} label={t('emergencyRunway.liquid')} value={formatCurrency(data.liquidBalance, currency)} />
          <Row styles={styles} label={t('emergencyRunway.avgSpend')} value={formatCurrency(data.avgMonthlySpend, currency)} />
          <Row styles={styles} label={t('emergencyRunway.target', { n: 3 })} value={formatCurrency(data.target3, currency)} />
          <Row styles={styles} label={t('emergencyRunway.target', { n: 6 })} value={formatCurrency(data.target6, currency)} />
          <Text style={styles.estimate}>{t('emergencyRunway.estimate', { n: data.monthsObserved })}</Text>
          {canEdit && data.avgMonthlySpend > 0 && (
            <View style={styles.actions}>
              {([3, 6] as const).map((m) => (
                <TouchableOpacity key={m} style={styles.btn} disabled={busy} onPress={() => create(m)} accessibilityRole="button">
                  <Text style={styles.btnText}>{t('emergencyRunway.createGoal', { n: m })}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function Row({ styles, label, value }: { styles: ReturnType<typeof createStyles>; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
  },
  titleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  chevron: { marginLeft: 'auto' as const },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  value: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginTop: theme.spacing[2] },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginTop: theme.spacing[1] },
  details: { marginTop: theme.spacing[3], gap: theme.spacing[2] },
  row: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing[3] },
  rowLabel: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flex: 1 },
  rowValue: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  estimate: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary },
  actions: { flexDirection: 'row' as const, gap: theme.spacing[2], marginTop: theme.spacing[2], flexWrap: 'wrap' as const },
  btn: {
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
  },
  btnText: { ...theme.textStyles.bodySm, color: theme.colors.primary },
});
