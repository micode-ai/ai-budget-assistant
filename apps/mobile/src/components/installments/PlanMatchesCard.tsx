import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentMatch, InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { api } from '@/services/api';
import { useInstallmentStore } from '@/stores/installmentStore';
import { formatPlanDate } from '@/features/installments/installmentDisplay';
import { offerStopRepeating } from '@/features/installments/offerStopRepeating';
import { getIntlLocale } from '@/i18n';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';

/**
 * Expenses already in the list that look like this plan's payments, to tie together in one tap. Only those
 * whose name or category fits start ticked: an equal amount alone can be a coincidence. Draws nothing when
 * there is nothing to offer.
 */
export function PlanMatchesCard({ plan }: { plan: InstallmentPlan }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const linkExpenses = useInstallmentStore((s) => s.linkExpenses);
  const [matches, setMatches] = useState<InstallmentMatch[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // `plan` is a new object after every write, so a payment made or undone looks again.
  useEffect(() => {
    let stale = false;
    api
      .getInstallmentMatches(plan.id)
      .then((list) => {
        if (stale) return;
        setMatches(list);
        setPicked(list.filter((m) => m.likely).map((m) => m.paymentId));
      })
      .catch((e: unknown) => console.warn('[installments] matches load failed', e));
    return () => {
      stale = true;
    };
  }, [plan]);

  if (matches.length === 0) return null;

  const link = async () => {
    setSaving(true);
    try {
      const chosen = matches.filter((m) => picked.includes(m.paymentId));
      await linkExpenses(
        plan.id,
        chosen.map((m) => ({ paymentId: m.paymentId, expenseId: m.expense.id })),
      );
      // Gone at once: the fresh list is still on its way.
      setMatches([]);
      offerStopRepeating(chosen.filter((m) => m.repeats).map((m) => m.expense.id));
    } catch (e) {
      console.warn('[installments] link failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('servicePlans.matches.title')}</Text>
      <Text style={styles.hint}>{t('servicePlans.matches.hint')}</Text>
      {matches.map((m) => {
        const on = picked.includes(m.paymentId);
        const title = m.expense.title || plan.name;
        const amount = formatCurrency(m.amount, plan.currencyCode);
        return (
          <Pressable
            key={m.paymentId}
            style={styles.row}
            onPress={() => setPicked((p) => (on ? p.filter((id) => id !== m.paymentId) : [...p, m.paymentId]))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${title} ${amount}`}
          >
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? theme.colors.primary : theme.colors.textTertiary} />
            <View style={styles.rowText}>
              <Text style={styles.name} numberOfLines={1}>{title}</Text>
              <Text style={styles.hint}>
                {t('servicePlans.matches.row', {
                  date: formatPlanDate(m.expense.date, locale),
                  seq: m.seq,
                  due: formatPlanDate(m.dueDate, locale),
                })}
              </Text>
            </View>
            <Text style={styles.amount}>{amount}</Text>
          </Pressable>
        );
      })}
      <Button
        label={t('servicePlans.matches.link', { count: picked.length })}
        onPress={() => void link()}
        loading={saving}
        disabled={saving || picked.length === 0}
        icon="link-outline"
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginTop: theme.spacing[4],
    gap: theme.spacing[2],
    ...theme.shadows.sm,
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3], paddingVertical: theme.spacing[2] },
  rowText: { flex: 1, minWidth: 0 },
  name: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  amount: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
});
