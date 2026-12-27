import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Vehicle } from '@budget/shared-types';
import { useAccountStore } from '@/stores/accountStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { policiesToSuggest } from '@/features/vehicles/vehicleRenewals';
import { parseDay } from '@/features/vehicles/vehicleDisplay';
import { formatCurrency } from '@budget/shared-utils';
import { showAlert } from '@/utils/alert';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';

/**
 * The vehicle screen's insurance card (phone and desktop): the linked policies with insurer,
 * premium and renewal, each opening the policy. With none linked, a policy that renews on the
 * vehicle's insurance date is offered. Draws nothing otherwise.
 */
export function VehicleInsuranceCard({ vehicle }: { vehicle: Vehicle }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const accountId = useAccountStore((s) => s.currentAccountId);
  const { subscriptions, loadedAccountId, loadSubscriptions, updateSubscription } = useUserSubscriptionStore();
  const [linking, setLinking] = useState<string | null>(null);

  // The policy screen reads the store, and the suggestion needs the unlinked policies.
  useEffect(() => {
    void loadSubscriptions();
  }, [accountId, loadSubscriptions]);

  const linked = vehicle.insurancePolicies ?? [];
  // Never offered from another account's list.
  const suggested = canEdit && !vehicle.archivedAt && loadedAccountId === accountId ? policiesToSuggest(vehicle, subscriptions) : [];
  if (linked.length === 0 && suggested.length === 0) return null;

  const dayFormat = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

  const link = async (id: string) => {
    setLinking(id);
    try {
      await updateSubscription(id, { vehicleId: vehicle.id });
    } catch (e) {
      console.warn('[vehicles] link failed:', e instanceof Error ? e.message : String(e));
      showAlert(t('common.error'), t('vehicles.saveFailed'));
    } finally {
      setLinking(null);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('vehicles.renewal_insurance')}</Text>
      {linked.map((p, i) => (
        <TouchableOpacity
          key={p.id}
          style={[styles.row, i > 0 && styles.divider]}
          onPress={() => router.push(`/subscriptions/${p.id}` as any)}
          accessibilityRole="link"
        >
          <View style={styles.rowText}>
            <Text style={styles.name} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={styles.meta}>
              {`${formatCurrency(p.amount, p.currencyCode)} · ${t(`subscriptionManager.cycle.${p.billingCycle}`)}`}
            </Text>
            <Text style={styles.meta}>
              {!p.isActive
                ? t('vehicles.policyInactive')
                : p.renewalDate
                  ? t('insurance.renewsOn', { date: dayFormat.format(parseDay(p.renewalDate)) })
                  : t('insurance.noRenewal')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      ))}
      {suggested.map((s) => (
        <View key={s.id} style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.meta}>{t('vehicles.linkSuggestion', { name: s.name })}</Text>
            <TouchableOpacity
              onPress={() => void link(s.id)}
              disabled={linking !== null}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={[styles.link, linking !== null && styles.busy]}>{t('vehicles.linkPolicy')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  cardTitle: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, marginBottom: theme.spacing[2] },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2], paddingVertical: theme.spacing[2] },
  divider: { borderTopWidth: 1, borderTopColor: theme.colors.borderLight },
  rowText: { flex: 1, minWidth: 0 },
  name: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  meta: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  link: { ...theme.textStyles.bodySmMedium, color: theme.colors.primary, marginTop: theme.spacing[1] },
  busy: { opacity: 0.6 },
});
