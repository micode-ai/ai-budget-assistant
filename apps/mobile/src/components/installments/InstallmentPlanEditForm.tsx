import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentPlan, ServiceKind } from '@budget/shared-types';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { DatePicker } from '@/components/DatePicker';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useCategoryStore } from '@/stores/categoryStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { getIntlLocale } from '@/i18n';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import {
  INSTALLMENT_NAME_MAX,
  buildUpdateInput,
  editedTotal,
  formatPlanDate,
} from '@/features/installments/installmentDisplay';
import { SERVICE_KINDS, planTitle, serviceLabelKey } from '@/features/installments/servicePlan';
import { InstallmentChip } from './InstallmentChip';

interface Props {
  plan: InstallmentPlan;
  /** Saved or discarded: the detail goes back to the schedule. */
  onDone: () => void;
}

/**
 * Edits a plan in place inside `InstallmentPlanDetail`, so the phone screen and the desktop dialog get
 * it from one component. Name and category, plus the date and amount of every UNPAID payment; paid
 * ones are not listed because they are locked.
 */
export function InstallmentPlanEditForm({ plan, onDone }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const updatePlan = useInstallmentStore((s) => s.updatePlan);
  const categories = useCategoryStore((s) => s.categories);
  const categoriesReady = useCategoryStore((s) => s.isInitialized);
  const loadCategories = useCategoryStore((s) => s.loadCategories);

  const [name, setName] = useState(planTitle(plan.name, plan.service, t));
  const [service, setService] = useState<ServiceKind | null>(plan.service ?? null);
  // `undefined` until the user picks, so an unmatched local/server id is never written back.
  const [categoryId, setCategoryId] = useState<string | null | undefined>(undefined);
  const [rows, setRows] = useState(() =>
    plan.payments
      .filter((p) => p.status === 'pending')
      .sort((a, b) => a.seq - b.seq)
      .map((p) => ({ id: p.id, seq: p.seq, amount: p.amount.toFixed(2), dueDate: p.dueDate })),
  );
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!categoriesReady) void loadCategories();
  }, [categoriesReady, loadCategories]);

  const selectedCategory = categoryId === undefined ? plan.categoryId : categoryId;
  const expenseCategories = useMemo(
    () => pickableCategories(categories, [selectedCategory]).filter((c) => c.type === 'expense' || !c.type),
    [categories, selectedCategory],
  );

  const parsed = rows.map((r) => ({ id: r.id, amount: parseAmount(r.amount), dueDate: r.dueDate }));
  const setRow = (id: string, patch: { amount?: string; dueDate?: string }) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const save = async () => {
    const result = buildUpdateInput(plan, { name, categoryId, payments: parsed });
    if (!result.ok) {
      showAlert(t('common.error'), t(`installments.errors.${result.error}`));
      return;
    }
    if (service && service !== plan.service) result.input.service = service;
    if (Object.keys(result.input).length === 0) {
      onDone();
      return;
    }
    setSaving(true);
    try {
      await updatePlan(plan.id, result.input);
      onDone();
    } catch (e) {
      console.warn('[installments] update failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {service ? (
          <>
            <Text style={styles.label}>{t('servicePlans.service')}</Text>
            <View style={styles.chips}>
              {SERVICE_KINDS.map((k) => (
                <InstallmentChip key={k} label={t(serviceLabelKey(k))} selected={service === k} onPress={() => setService(k)} />
              ))}
            </View>
          </>
        ) : null}
        <Text style={styles.label}>{t('installments.form.name')}</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={INSTALLMENT_NAME_MAX} />

        <Text style={styles.label}>{t('installments.form.category')}</Text>
        <View style={styles.chips}>
          <InstallmentChip
            label={t('installments.form.noCategory')}
            selected={selectedCategory === null}
            onPress={() => setCategoryId(null)}
          />
          {expenseCategories.map((c) => (
            <InstallmentChip
              key={c.id}
              label={c.name}
              selected={selectedCategory === c.id}
              onPress={() => setCategoryId(c.id)}
            />
          ))}
        </View>

        {rows.length > 0 ? <Text style={styles.label}>{t('installments.edit.unpaid')}</Text> : null}
        {rows.map((r) => (
          <View key={r.id}>
            <View style={styles.row}>
              <Text style={styles.seq}>{r.seq}.</Text>
              <TouchableOpacity
                style={[styles.input, styles.dateButton]}
                onPress={() => setPickingId(r.id)}
                accessibilityRole="button"
              >
                <Ionicons name="calendar-outline" size={18} color={theme.colors.textPrimary} />
                <Text style={styles.dateText}>{formatPlanDate(r.dueDate, locale)}</Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.input, styles.amount]}
                value={r.amount}
                onChangeText={(amount) => setRow(r.id, { amount })}
                keyboardType="decimal-pad"
                accessibilityLabel={t('installments.edit.amount', { seq: r.seq })}
              />
            </View>
            {pickingId === r.id ? (
              <>
                <DatePicker
                  value={fromDateInputValue(r.dueDate, new Date()) ?? new Date()}
                  iosDisplay="inline"
                  onChange={(picked) => {
                    // iOS keeps its inline calendar open behind a Done button; Android and web close on pick.
                    if (Platform.OS !== 'ios') setPickingId(null);
                    if (picked) setRow(r.id, { dueDate: toDateInputValue(picked) });
                  }}
                />
                {Platform.OS === 'ios' ? (
                  <Button label={t('common.done')} onPress={() => setPickingId(null)} variant="ghost" size="sm" />
                ) : null}
              </>
            ) : null}
          </View>
        ))}

        <Text style={styles.total}>
          {t('installments.edit.newTotal', {
            amount: formatCurrency(editedTotal(plan, parsed), plan.currencyCode),
          })}
        </Text>
      </ScrollView>
      <View style={styles.footer}>
        <Button label={t('common.save')} onPress={() => void save()} loading={saving} disabled={saving} icon="checkmark" />
        <Button label={t('common.cancel')} onPress={onDone} variant="ghost" disabled={saving} />
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (theme: Theme) => ({
  flex: { flex: 1 },
  content: { padding: theme.spacing[4], paddingBottom: theme.spacing[8] },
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
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  seq: { ...theme.textStyles.bodyMedium, color: theme.colors.textSecondary, minWidth: 28 },
  dateButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  dateText: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  amount: { width: 120, textAlign: 'right' as const },
  total: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[3],
  },
  footer: {
    padding: theme.spacing[4],
    gap: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.background,
  },
});
