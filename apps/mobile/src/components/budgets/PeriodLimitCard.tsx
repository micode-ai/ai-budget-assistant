import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Budget } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { Button } from '@/components/shared/Button';
import { useBudgetStore } from '@/stores/budgetStore';
import { useAccountStore } from '@/stores/accountStore';
import { useFinancialMonth } from '@/hooks/useFinancialMonth';
import { getAccountEncryptionTier } from '@/services/encryptionHelper';
import { periodLimitSlots, type PeriodLimitSlot } from '@/features/budgets/periodLimit';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface PeriodLimitCardProps {
  budget: Budget;
  /** The period the detail screen is showing. */
  referenceDate: Date;
}

/**
 * "A different limit for this period (or the next one) only". Shared by the phone screen and the
 * desktop dialog through `BudgetDetailView`.
 */
export function PeriodLimitCard({ budget, referenceDate }: PeriodLimitCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const { anchorDay } = useFinancialMonth();
  const setPeriodLimit = useBudgetStore((s) => s.setPeriodLimit);
  const removePeriodLimit = useBudgetStore((s) => s.removePeriodLimit);

  const [tier, setTier] = useState<number | null>(null);
  const [editing, setEditing] = useState<PeriodLimitSlot['kind'] | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    getAccountEncryptionTier(budget.accountId).then((value) => {
      if (alive) setTier(value);
    });
    return () => {
      alive = false;
    };
  }, [budget.accountId]);

  // Stepping to another period must not carry a half-typed amount over to it.
  useEffect(() => setEditing(null), [referenceDate, budget.id]);

  const slots = periodLimitSlots(budget, referenceDate, anchorDay);
  // At tier 2 a readable limit would sit beside the encrypted one, so the server refuses it.
  const writable = canEdit && tier !== null && tier < 2;
  const visible = slots.filter((s) => s.override || (writable && s.editable));
  if (visible.length === 0) return null;

  const money = (value: number) => formatCurrency(value, budget.currencyCode);

  const startEditing = (s: PeriodLimitSlot) => {
    setEditing(s.kind);
    setAmount(String(s.override?.amount ?? budget.amount));
    setNote(s.override?.note ?? '');
  };

  const run = async (write: () => Promise<void>) => {
    setSaving(true);
    try {
      await write();
      setEditing(null);
    } catch {
      showAlert(t('common.error'), t('budgetDetail.periodLimit.failed'));
    } finally {
      setSaving(false);
    }
  };

  const save = (s: PeriodLimitSlot) => {
    const value = Number(amount.replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) {
      showAlert(t('common.error'), t('budgetNew.errorAmount'));
      return;
    }
    run(async () => {
      const old = s.override?.periodStart.slice(0, 10);
      await setPeriodLimit(budget.id, s.periodStart, value, tier === 0 ? note.trim() : undefined);
      // A moved financial month leaves a row under another day of this window, which would win.
      // Removed second, so a failure never loses the limit the period had.
      if (old && old !== s.periodStart) await removePeriodLimit(budget.id, old);
    });
  };

  const slotLabel = (s: PeriodLimitSlot): string | null => {
    if (s.kind === 'next') return t('budgetDetail.periodLimit.nextPeriod');
    return s.editable ? t('budgetDetail.periodLimit.thisPeriod') : null;
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('budgetDetail.periodLimit.title')}</Text>
      {visible.map((s) => (
        <View key={s.kind} style={styles.slot}>
          {s.override && (
            <>
              {slotLabel(s) && <Text style={styles.label}>{slotLabel(s)}</Text>}
              <Text style={styles.value}>
                {t('budgetDetail.periodLimit.adjusted', {
                  limit: money(s.override.amount),
                  base: money(budget.amount),
                })}
              </Text>
              {!!s.override.note && <Text style={styles.label}>{s.override.note}</Text>}
            </>
          )}

          {writable && s.editable && editing !== s.kind && (
            <TouchableOpacity onPress={() => startEditing(s)} disabled={saving} hitSlop={8}>
              <Text style={styles.link}>
                {t(
                  s.kind === 'next'
                    ? 'budgetDetail.periodLimit.changeNext'
                    : 'budgetDetail.periodLimit.changeThis',
                )}
              </Text>
            </TouchableOpacity>
          )}

          {writable && s.editable && editing === s.kind && (
            <View style={styles.form}>
              <Text style={styles.label}>{slotLabel(s)}</Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                accessibilityLabel={t('budgetDetail.periodLimit.amount')}
                placeholder={t('budgetDetail.periodLimit.amount')}
                placeholderTextColor={theme.colors.textTertiary}
                autoFocus
              />
              {tier === 0 && (
                <TextInput
                  style={styles.input}
                  value={note}
                  onChangeText={setNote}
                  maxLength={200}
                  accessibilityLabel={t('budgetDetail.periodLimit.note')}
                  placeholder={t('budgetDetail.periodLimit.note')}
                  placeholderTextColor={theme.colors.textTertiary}
                />
              )}
              <View style={styles.actions}>
                <Button
                  label={t('common.save')}
                  onPress={() => save(s)}
                  loading={saving}
                  size="sm"
                />
                <Button
                  label={t('common.cancel')}
                  onPress={() => setEditing(null)}
                  variant="secondary"
                  disabled={saving}
                  size="sm"
                />
              </View>
              {s.override && (
                <TouchableOpacity
                  onPress={() =>
                    run(() => removePeriodLimit(budget.id, s.override!.periodStart.slice(0, 10)))
                  }
                  disabled={saving}
                  hitSlop={8}
                >
                  <Text style={styles.link}>{t('budgetDetail.periodLimit.remove')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.md,
  },
  title: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
  },
  slot: {
    marginTop: theme.spacing[3],
    gap: theme.spacing[1],
  },
  label: {
    fontSize: 13,
    fontFamily: fontFamilies.regular,
    color: theme.colors.textSecondary,
  },
  value: {
    fontSize: 15,
    fontFamily: fontFamilies.medium,
    color: theme.colors.textPrimary,
  },
  link: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.primary,
    paddingVertical: theme.spacing[1],
  },
  form: {
    gap: theme.spacing[2],
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.divider,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    fontSize: 16,
    fontFamily: fontFamilies.regular,
    color: theme.colors.textPrimary,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
  },
});
