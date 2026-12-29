import { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { fontFamilies } from '@/theme/typography';
import { showAlert } from '@/utils/alert';
import { useInstallmentStore } from '@/stores/installmentStore';
import { useAccountStore } from '@/stores/accountStore';
import { offerStopRepeating } from '@/features/installments/offerStopRepeating';
import { planTitle } from '@/features/installments/servicePlan';
import { recordBill } from '@/features/analytics/recordBill';
import type { BillChecklistItem, BillsChecklistResponse } from '@budget/shared-types';

interface Props {
  checklist: BillsChecklistResponse;
}

/** `YYYY-MM-DD` as a LOCAL date — never `new Date(string)`, which reads it as UTC. */
function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * "What is left to pay this month", from `GET /insights/bills-checklist`.
 * Rows tick themselves when the matching payment is booked; a probable but
 * unconfirmed payment is only hinted. A plan payment whose expense is recorded
 * but not tied to it offers to tie them. Shared by phone and desktop;
 * docs/contracts/monthly-bills-checklist.md.
 */
export function BillsChecklistCard({ checklist }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const currency = checklist.baseCurrency;
  const dayFormat = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short' });
  const total = checklist.items.length;
  const canEdit = useAccountStore((st) => st.canEdit());
  const linkExpenses = useInstallmentStore((st) => st.linkExpenses);
  // Hides the button at once; the refreshed checklist arrives later.
  const [linking, setLinking] = useState<string[]>([]);

  const link = async ({ paymentId, planId, expenseId, repeats }: NonNullable<BillChecklistItem['link']>) => {
    setLinking((l) => [...l, paymentId]);
    try {
      await linkExpenses(planId, [{ paymentId, expenseId }]);
      if (repeats) offerStopRepeating([expenseId]);
    } catch (e) {
      console.warn('[bills] link failed', e);
      setLinking((l) => l.filter((id) => id !== paymentId));
      showAlert(t('common.error'), t('installments.errorGeneric'));
    }
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('analytics.billsTitle')}</Text>
      <View style={styles.card}>
        <Text style={styles.headline}>
          {checklist.dueCount === 0
            ? t('analytics.billsAllPaid')
            : t('analytics.billsRemaining', { amount: formatCurrency(checklist.totalRemaining, currency) })}
        </Text>
        <Text style={styles.progress}>
          {t('analytics.billsProgress', { paid: checklist.paidCount, total })}
        </Text>
        {checklist.items.map((item) => {
          const paid = item.status === 'paid';
          const overdue = item.status === 'overdue';
          const label = item.source === 'installment' ? planTitle(item.label, null, t) : item.label;
          const found = canEdit && item.link && !linking.includes(item.link.paymentId) ? item.link : null;
          const showRecord = canEdit && !paid && !!item.recordPrefill;
          return (
            <TouchableOpacity
              key={item.key}
              style={styles.row}
              onPress={() => router.push(item.route as never)}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${formatCurrency(item.amount, currency)}`}
              accessibilityState={{ checked: paid }}
            >
              <Ionicons
                name={paid ? 'checkmark-circle' : overdue ? 'alert-circle' : 'ellipse-outline'}
                size={22}
                color={paid ? theme.colors.success : overdue ? theme.colors.danger : theme.colors.textTertiary}
              />
              <View style={styles.rowText}>
                <Text style={[styles.label, paid && styles.paidText]} numberOfLines={1}>{label}</Text>
                <Text style={[styles.meta, overdue && { color: theme.colors.danger }]} numberOfLines={1}>
                  {overdue ? `${t('analytics.billsOverdue')} · ` : ''}
                  {dayFormat.format(parseDay(item.dueDate))}
                  {item.suggestedExpenseId && !paid ? ` · ${t('analytics.billsSuggested')}` : ''}
                </Text>
                {found && (
                  <Text style={styles.meta} numberOfLines={2}>
                    {t('analytics.billsFound', {
                      title: found.title || label,
                      date: dayFormat.format(parseDay(found.date)),
                      amount: formatCurrency(found.amount, found.currencyCode),
                    })}
                  </Text>
                )}
              </View>
              {found && (
                <TouchableOpacity
                  style={styles.recordBtn}
                  onPress={() => void link(found)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('analytics.billsLink')} ${label}`}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                >
                  <Text style={styles.recordText}>{t('analytics.billsLink')}</Text>
                </TouchableOpacity>
              )}
              {showRecord && (
                <TouchableOpacity
                  style={styles.recordBtn}
                  onPress={() => item.recordPrefill && recordBill(item.recordPrefill)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('analytics.billsRecord')} ${label}`}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                >
                  <Text style={styles.recordText}>{t('analytics.billsRecord')}</Text>
                </TouchableOpacity>
              )}
              <Text style={[styles.amount, paid && styles.paidText]}>{formatCurrency(item.amount, currency)}</Text>
            </TouchableOpacity>
          );
        })}
        {checklist.fxApproximate && <Text style={styles.note}>{t('analytics.billsFx')}</Text>}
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
  headline: { ...theme.textStyles.bodyMedium, fontFamily: fontFamilies.semiBold, color: theme.colors.textPrimary },
  progress: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginBottom: theme.spacing[2] },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3], paddingVertical: theme.spacing[2] },
  rowText: { flex: 1, minWidth: 0 },
  label: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  meta: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  amount: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
  paidText: { color: theme.colors.textTertiary, textDecorationLine: 'line-through' as const },
  recordBtn: {
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[1],
  },
  recordText: { ...theme.textStyles.caption, fontFamily: fontFamilies.semiBold, color: theme.colors.primary },
  note: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: theme.spacing[2] },
});
