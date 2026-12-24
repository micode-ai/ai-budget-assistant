import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { InsuranceClaim, InsuranceClaimStatus } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { formatPlanDay } from '@/features/plan/planSummaries';
import { toDateInputValue, fromDateInputValue } from '@/utils/dateInput';
import { claimErrorKey, incomeKey, parseClaimAmount, payoutCandidates } from '@/features/subscriptions/policyClaims';
import { useIncomeStore } from '@/stores/incomeStore';
import { transactionDay } from '@/features/analytics/localDayKey';
import { DatePicker } from '@/components/DatePicker';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import type { InsuranceClaimInput } from '@/services/userSubscriptions.api';

const STATUSES: InsuranceClaimStatus[] = ['sent', 'paid', 'rejected'];

interface Props {
  claim: InsuranceClaim | null;
  claims: InsuranceClaim[];
  currencyCode: string;
  /** Encrypted account: the server refuses a note. */
  encrypted: boolean;
  onSave: (input: InsuranceClaimInput) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
}

export function ClaimForm({ claim, claims, currencyCode, encrypted, onSave, onCancel, onDelete }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const { incomes, loadIncomes } = useIncomeStore();
  const [date, setDate] = useState(claim?.date ?? toDateInputValue(new Date()));
  const [amount, setAmount] = useState(claim ? String(claim.amount) : '');
  const [note, setNote] = useState(claim?.note ?? '');
  const [status, setStatus] = useState<InsuranceClaimStatus>(claim?.status ?? 'sent');
  const [incomeId, setIncomeId] = useState<string | null>(claim?.income?.id ?? null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === 'paid') void loadIncomes();
  }, [status, loadIncomes]);

  const candidates = payoutCandidates(incomes, claims, date, claim?.id ?? null);
  const choices = candidates.map((i) => ({
    id: incomeKey(i),
    label: `${formatPlanDay(toDateInputValue(transactionDay(i.date)), locale)} · ${formatCurrency(i.amount, i.currencyCode)}${i.description ? ` · ${i.description}` : ''}`,
  }));
  // The linked income stays selectable even when it is older than the recent ones.
  const linked = claim?.income;
  if (linked && !choices.some((c) => c.id === linked.id)) {
    choices.unshift({
      id: linked.id,
      label: `${formatPlanDay(linked.date, locale)} · ${formatCurrency(linked.amount, linked.currencyCode as any)}`,
    });
  }

  const save = async () => {
    const value = parseClaimAmount(amount);
    if (value === null) {
      showAlert(t('common.error'), t('policyRecord.errorAmount'));
      return;
    }
    setSaving(true);
    try {
      await onSave({
        date,
        amount: value,
        status,
        // Only when changed, so an old note survives an account that became encrypted.
        ...(note.trim() !== (claim?.note ?? '') && { note: note.trim() || null }),
        ...(status === 'paid' && incomeId !== (claim?.income?.id ?? null) && { incomeId }),
      });
    } catch (e) {
      showAlert(t('common.error'), t(`policyRecord.${claimErrorKey(e)}`));
      setSaving(false);
    }
  };

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <TouchableOpacity
      key={key}
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.form}>
      <Text style={styles.label}>{t('policyRecord.date')}</Text>
      <TouchableOpacity style={styles.input} onPress={() => setPicking(true)} accessibilityRole="button">
        <Text style={styles.inputText}>{formatPlanDay(date, locale)}</Text>
      </TouchableOpacity>
      {picking && (
        <DatePicker
          value={fromDateInputValue(date, new Date()) ?? new Date()}
          maximumDate={new Date()}
          onChange={(d) => {
            setPicking(false);
            if (d) setDate(toDateInputValue(d));
          }}
        />
      )}

      <Text style={styles.label}>{t('policyRecord.amount', { currency: currencyCode })}</Text>
      <TextInput style={[styles.input, styles.inputText]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

      <View style={styles.chips}>
        {STATUSES.map((s) => chip(s, t(`policyRecord.status.${s}`), status === s, () => setStatus(s)))}
      </View>

      {status === 'paid' && (
        <>
          <Text style={styles.label}>{t('policyRecord.incomeLabel')}</Text>
          {choices.length === 0 ? (
            <Text style={styles.hint}>{t('policyRecord.incomeNone')}</Text>
          ) : (
            <View style={styles.chips}>
              {chip('none', t('policyRecord.noIncome'), incomeId === null, () => setIncomeId(null))}
              {choices.map((c) => chip(c.id, c.label, incomeId === c.id, () => setIncomeId(c.id)))}
            </View>
          )}
        </>
      )}

      {(!encrypted || !!claim?.note) && (
        <>
          <Text style={styles.label}>{t('policyRecord.note')}</Text>
          <TextInput
            style={[styles.input, styles.inputText, styles.note]}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={500}
          />
        </>
      )}
      <Text style={styles.hint}>{t(encrypted ? 'policyRecord.noteEncrypted' : 'policyRecord.notePrivacy')}</Text>

      <Button label={t('common.save')} icon="checkmark" onPress={save} loading={saving} />
      <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} disabled={saving} />
      {onDelete && <Button label={t('common.delete')} variant="danger" onPress={onDelete} disabled={saving} />}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  form: { gap: theme.spacing[2], paddingVertical: theme.spacing[2] },
  label: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  hint: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  input: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
  },
  inputText: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  note: { minHeight: 72, textAlignVertical: 'top' as const },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  chip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chipTextActive: { color: theme.colors.textInverse },
});
