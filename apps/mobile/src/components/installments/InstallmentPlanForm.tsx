import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useTranslation } from 'react-i18next';
import type { InstallmentIntervalUnit, InstallmentPlan } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES, formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { DatePicker } from '@/components/DatePicker';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { getIntlLocale } from '@/i18n';
import { toDateInputValue } from '@/utils/dateInput';
import {
  INSTALLMENT_NAME_MAX,
  buildCreateInput,
  formatPlanDate,
  previewPayments,
} from '@/features/installments/installmentDisplay';

interface Props {
  /** Called with the created plan; the host closes the screen or dialog. */
  onDone: (plan: InstallmentPlan) => void;
}

/**
 * The create form for an instalment plan (ABA-914). Hosted unchanged by the
 * phone route (`app/installments/new.tsx`) and the desktop dialog. Nothing is
 * booked on create — each payment becomes an expense when it is paid.
 */
export function InstallmentPlanForm({ onDone }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const account = useAccountStore((s) => s.currentAccount());
  const createPlan = useInstallmentStore((s) => s.createPlan);
  const categories = useCategoryStore((s) => s.categories);
  const categoriesReady = useCategoryStore((s) => s.isInitialized);
  const loadCategories = useCategoryStore((s) => s.loadCategories);

  const [name, setName] = useState('');
  const [total, setTotal] = useState('');
  const [currencyCode, setCurrencyCode] = useState<string>(account?.currencyCode || 'USD');
  const [count, setCount] = useState('3');
  const [unit, setUnit] = useState<InstallmentIntervalUnit>('month');
  const [every, setEvery] = useState('1');
  const [firstDue, setFirstDue] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, d.getDate(), 12);
  });
  const [showDate, setShowDate] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!categoriesReady) void loadCategories();
  }, [categoriesReady, loadCategories]);

  const expenseCategories = useMemo(
    () => pickableCategories(categories, [categoryId]).filter((c) => c.type === 'expense' || !c.type),
    [categories, categoryId],
  );

  const totalNumber = parseAmount(total);
  const preview = previewPayments(totalNumber, Number(count));

  const submit = async () => {
    const result = buildCreateInput({
      name,
      totalAmount: totalNumber,
      currencyCode,
      paymentCount: count,
      intervalUnit: unit,
      intervalCount: every,
      firstDueDate: firstDue,
      categoryId,
    });
    if (!result.ok) {
      showAlert(t('common.error'), t(`installments.errors.${result.error}`));
      return;
    }
    setSubmitting(true);
    try {
      const plan = await createPlan(result.input);
      onDone(plan);
    } catch (e) {
      console.warn('[installments] create failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
    } finally {
      setSubmitting(false);
    }
  };

  const onDateChange = (picked?: Date) => {
    // iOS keeps its inline calendar open behind a Done button; Android and web close on pick.
    if (Platform.OS !== 'ios') setShowDate(false);
    if (picked) setFirstDue(picked);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.hint}>{t('installments.form.hint')}</Text>

        <Text style={styles.label}>{t('installments.form.name')}</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={t('installments.form.namePlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          maxLength={INSTALLMENT_NAME_MAX}
        />

        <Text style={styles.label}>{t('installments.form.total')}</Text>
        <TextInput
          style={styles.input}
          value={total}
          onChangeText={setTotal}
          placeholder="0.00"
          placeholderTextColor={theme.colors.textTertiary}
          keyboardType="decimal-pad"
        />

        <Text style={styles.label}>{t('installments.form.currency')}</Text>
        <View style={styles.chips}>
          {SUPPORTED_CURRENCIES.map((c) => (
            <Chip key={c.code} label={c.code} selected={currencyCode === c.code} onPress={() => setCurrencyCode(c.code)} />
          ))}
        </View>

        <View style={styles.twoCols}>
          <View style={styles.col}>
            <Text style={styles.label}>{t('installments.form.count')}</Text>
            <TextInput
              style={styles.input}
              value={count}
              onChangeText={setCount}
              keyboardType="number-pad"
              maxLength={3}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>{t('installments.form.every')}</Text>
            <TextInput
              style={styles.input}
              value={every}
              onChangeText={setEvery}
              keyboardType="number-pad"
              maxLength={2}
            />
          </View>
        </View>
        <View style={styles.chips}>
          <Chip label={t('installments.form.unitMonth')} selected={unit === 'month'} onPress={() => setUnit('month')} />
          <Chip label={t('installments.form.unitWeek')} selected={unit === 'week'} onPress={() => setUnit('week')} />
        </View>

        <Text style={styles.label}>{t('installments.form.firstDue')}</Text>
        <TouchableOpacity style={styles.dateButton} onPress={() => setShowDate(true)} accessibilityRole="button">
          <Ionicons name="calendar-outline" size={20} color={theme.colors.textPrimary} />
          <Text style={styles.dateText}>{formatPlanDate(toDateInputValue(firstDue), locale)}</Text>
        </TouchableOpacity>
        {showDate ? <DatePicker value={firstDue} iosDisplay="inline" onChange={onDateChange} /> : null}
        {Platform.OS === 'ios' && showDate ? (
          <Button label={t('common.done')} onPress={() => setShowDate(false)} variant="ghost" size="sm" />
        ) : null}

        <Text style={styles.label}>{t('installments.form.category')}</Text>
        <View style={styles.chips}>
          <Chip label={t('installments.form.noCategory')} selected={categoryId === null} onPress={() => setCategoryId(null)} />
          {expenseCategories.map((c) => (
            <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
          ))}
        </View>

        {preview ? (
          <View style={styles.preview}>
            <Text style={styles.previewText}>
              {t('installments.form.preview', {
                count: Number(count),
                amount: formatCurrency(preview.regular, currencyCode),
              })}
              {preview.last !== preview.regular
                ? ` · ${t('installments.form.previewLast', { amount: formatCurrency(preview.last, currencyCode) })}`
                : ''}
            </Text>
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('installments.form.create')}
          onPress={() => void submit()}
          loading={submitting}
          disabled={submitting || !name.trim() || !total.trim()}
          icon="checkmark"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles(createStyles);
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  flex: { flex: 1 },
  content: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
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
  twoCols: { flexDirection: 'row' as const, gap: theme.spacing[3] },
  col: { flex: 1 },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[1],
  },
  chip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    maxWidth: 220,
  },
  chipSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  chipTextSelected: {
    color: theme.colors.textInverse,
  },
  dateButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
  },
  dateText: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
  },
  preview: {
    marginTop: theme.spacing[5],
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  previewText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  footer: {
    padding: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.background,
  },
});
