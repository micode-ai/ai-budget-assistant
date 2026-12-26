import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentPayoffCandidate, InstallmentPlan } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { DatePicker } from '@/components/DatePicker';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { api } from '@/services/api';
import { useInstallmentStore } from '@/stores/installmentStore';
import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { getIntlLocale } from '@/i18n';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { formatPlanDate } from '@/features/installments/installmentDisplay';

interface Props {
  plan: InstallmentPlan;
  /** Recorded or discarded: the detail goes back to the schedule. */
  onDone: () => void;
}

/**
 * Closes a plan with one payment, in place inside `InstallmentPlanDetail` (phone screen and desktop
 * dialog). The amount starts at what is left and can differ (a discount, a fee). If the transfer is
 * already recorded, that expense is linked instead of booking a second one.
 */
export function InstallmentPayoffForm({ plan, onDone }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const payOff = useInstallmentStore((s) => s.payOff);

  const [text, setText] = useState(() => plan.remainingAmount.toFixed(2));
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [picking, setPicking] = useState(false);
  const [candidates, setCandidates] = useState<InstallmentPayoffCandidate[]>([]);
  const [expenseId, setExpenseId] = useState<string | null>(null);
  /** The lookup for the current amount and date: confirming before it answers could book twice. */
  const [lookup, setLookup] = useState<'pending' | 'done' | 'failed'>('pending');
  const [saving, setSaving] = useState(false);
  const amount = Math.round(parseAmount(text) * 100) / 100;
  const count = plan.payments.filter((p) => p.status === 'pending').length;

  useEffect(() => {
    setCandidates([]);
    setExpenseId(null);
    if (!(amount > 0)) {
      setLookup('done');
      return;
    }
    setLookup('pending');
    let stale = false;
    const timer = setTimeout(() => {
      // Only an offer: a failed lookup says so and the payoff can still be recorded.
      api
        .getInstallmentPayoffCandidates(plan.id, date, amount)
        .then((found) => {
          if (stale) return;
          setCandidates(found);
          setLookup('done');
        })
        .catch((e) => {
          console.warn('[installments] payoff candidates failed', e);
          if (!stale) setLookup('failed');
        });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [plan.id, date, amount]);

  const save = async () => {
    if (!(amount > 0)) {
      showAlert(t('common.error'), t('installments.payoff.amountInvalid'));
      return;
    }
    setSaving(true);
    try {
      await payOff(plan.id, { amount, date, ...(expenseId ? { expenseId } : {}) });
      // The expense was booked on the server: pull it into the local list.
      void hydrateTransactions({ force: true }).catch((e: unknown) =>
        console.warn('[installments] transaction refresh failed', e),
      );
      onDone();
    } catch (e) {
      console.warn('[installments] payoff failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t('installments.payoff.title')}</Text>
        <Text style={styles.hint}>
          {t('installments.payoff.summary', {
            count,
            amount: formatCurrency(plan.remainingAmount, plan.currencyCode),
          })}
        </Text>

        <Text style={styles.label}>{t('installments.payoff.amount', { currency: plan.currencyCode })}</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          accessibilityLabel={t('installments.payoff.amount', { currency: plan.currencyCode })}
        />

        <Text style={styles.label}>{t('installments.payoff.date')}</Text>
        <TouchableOpacity
          style={[styles.input, styles.dateButton]}
          onPress={() => setPicking(true)}
          accessibilityRole="button"
        >
          <Ionicons name="calendar-outline" size={18} color={theme.colors.textPrimary} />
          <Text style={styles.dateText}>{formatPlanDate(date, locale)}</Text>
        </TouchableOpacity>
        {picking ? (
          <>
            <DatePicker
              value={fromDateInputValue(date, new Date()) ?? new Date()}
              iosDisplay="inline"
              onChange={(picked) => {
                // iOS keeps its inline calendar open behind a Done button; Android and web close on pick.
                if (Platform.OS !== 'ios') setPicking(false);
                if (picked) setDate(toDateInputValue(picked));
              }}
            />
            {Platform.OS === 'ios' ? (
              <Button label={t('common.done')} onPress={() => setPicking(false)} variant="ghost" size="sm" />
            ) : null}
          </>
        ) : null}

        {lookup === 'failed' ? <Text style={styles.hint}>{t('installments.payoff.lookupFailed')}</Text> : null}
        {candidates.length > 0 ? (
          <>
            <Text style={styles.label}>{t('installments.payoff.existing')}</Text>
            {candidates.map((c) => {
              const selected = expenseId === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.input, styles.candidate, selected && styles.candidateSelected]}
                  onPress={() => setExpenseId(selected ? null : c.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={selected ? theme.colors.primary : theme.colors.textTertiary}
                  />
                  <Text style={styles.candidateText} numberOfLines={1}>
                    {formatPlanDate(c.date, locale)}
                    {c.title ? ` · ${c.title}` : ''}
                  </Text>
                  <Text style={styles.dateText}>{formatCurrency(c.amount, plan.currencyCode)}</Text>
                </TouchableOpacity>
              );
            })}
          </>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t(expenseId ? 'installments.payoff.link' : 'installments.payoff.confirm')}
          onPress={() => void save()}
          loading={saving || lookup === 'pending'}
          disabled={saving || lookup === 'pending'}
          icon="checkmark"
        />
        <Button label={t('common.cancel')} onPress={onDone} variant="ghost" disabled={saving} />
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Theme) => ({
  flex: { flex: 1 },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[8] },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginTop: theme.spacing[2] },
  label: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  input: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[3],
  },
  dateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  dateText: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  candidate: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  candidateSelected: { borderColor: theme.colors.primary },
  candidateText: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flex: 1 },
  footer: {
    padding: theme.spacing[4],
    gap: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.background,
  },
});
