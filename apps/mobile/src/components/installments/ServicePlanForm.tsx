import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { InstallmentPlan, ServiceKind, UtilityDocumentReading } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES, formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { FormChip } from '@/components/shared/FormChip';
import { DatePicker } from '@/components/DatePicker';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { BillReader } from '@/components/utilities/BillReader';
import { pickableCategories } from '@/features/categories/categoryArchive';
import { useAccountStore } from '@/stores/accountStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useInstallmentStore } from '@/stores/installmentStore';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { getIntlLocale } from '@/i18n';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { INSTALLMENT_MAX_PAYMENTS, INSTALLMENT_NAME_MAX, formatPlanDate } from '@/features/installments/installmentDisplay';
import {
  SERVICE_KINDS,
  addRow,
  buildServicePlanInput,
  evenRows,
  overlappingSeries,
  rowsFromPayments,
  serviceLabelKey,
  type PlanRow,
} from '@/features/installments/servicePlan';

/** Which date is being picked: a row's, or the first date of an even table. */
type Picking = string | 'first' | null;

/**
 * A plan of advance payments for a household service, from the supplier's table (read from a photo or
 * PDF) or typed in. Hosted by `app/utilities/new-plan.tsx` and the desktop dialog. Nothing is booked
 * here: a payment becomes an expense when it is marked paid.
 */
export function ServicePlanForm({ onDone }: { onDone: (plan: InstallmentPlan) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const today = toDateInputValue(new Date());
  const account = useAccountStore((s) => s.currentAccount());
  const createPlan = useInstallmentStore((s) => s.createPlan);
  const expenses = useExpenseStore((s) => s.expenses);
  const stopRecurringExpense = useExpenseStore((s) => s.stopRecurringExpense);
  const categories = useCategoryStore((s) => s.categories);
  const categoriesReady = useCategoryStore((s) => s.isInitialized);
  const loadCategories = useCategoryStore((s) => s.loadCategories);

  const [service, setService] = useState<ServiceKind>('gas');
  const [name, setName] = useState('');
  const [property, setProperty] = useState('');
  const [currencyCode, setCurrencyCode] = useState<string>(account?.currencyCode || 'USD');
  // `undefined` until the user picks: the bills category is suggested.
  const [pickedCategory, setPickedCategory] = useState<string | null | undefined>(undefined);
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [even, setEven] = useState({ amount: '', count: '12', first: today });
  const [picking, setPicking] = useState<Picking>(null);
  const [replaced, setReplaced] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!categoriesReady) void loadCategories();
  }, [categoriesReady, loadCategories]);

  const billsCategory = categories.find((c) => c.systemKey === 'billsAndUtilities' && !c.isArchived)?.id ?? null;
  const categoryId = pickedCategory === undefined ? billsCategory : pickedCategory;
  const expenseCategories = useMemo(
    () => pickableCategories(categories, [categoryId]).filter((c) => c.type === 'expense' || !c.type),
    [categories, categoryId],
  );
  const series = useMemo(
    () => overlappingSeries(expenses, { name, categoryId }, new Date()),
    [expenses, name, categoryId],
  );
  const cents = rows.reduce((sum, r) => sum + (Math.round(parseAmount(r.amount) * 100) || 0), 0);
  const setRow = (key: string, patch: Partial<PlanRow>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const applyDocument = (doc: UtilityDocumentReading) => {
    if (doc.kind) setService(doc.kind);
    if (doc.bill.provider && !name.trim()) setName(doc.bill.provider);
    const currency = doc.bill.currencyCode;
    if (currency && SUPPORTED_CURRENCIES.some((c) => c.code === currency)) setCurrencyCode(currency);
    setRows(rowsFromPayments(doc.payments, today));
  };

  const evenAmount = parseAmount(even.amount);
  const evenCount = Number(even.count.trim());
  const evenValid =
    evenAmount > 0 && Number.isInteger(evenCount) && evenCount > 0 && evenCount <= INSTALLMENT_MAX_PAYMENTS;

  const submit = async () => {
    const result = buildServicePlanInput(
      { service, name, fallbackName: t(serviceLabelKey(service)), propertyLabel: property, currencyCode, categoryId, rows },
      parseAmount,
    );
    if (!result.ok) {
      const { error } = result;
      showAlert(
        t('common.error'),
        error.code === 'noRows' ? t('servicePlans.errors.noRows') : t('servicePlans.errors.rowInvalid', { seq: error.seq }),
      );
      return;
    }
    setSaving(true);
    try {
      const plan = await createPlan(result.input);
      const stopping = series.filter((s) => replaced.includes(s.id));
      const outcomes = await Promise.allSettled(stopping.map((s) => stopRecurringExpense(s.id)));
      if (outcomes.some((o) => o.status === 'rejected')) showAlert(t('common.error'), t('servicePlans.stopFailed'));
      onDone(plan);
    } catch (e) {
      console.warn('[installments] service plan create failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
      setSaving(false);
    }
  };

  const datePicker = (value: string, onPick: (day: string) => void) => (
    <>
      <DatePicker
        value={fromDateInputValue(value, new Date()) ?? new Date()}
        iosDisplay="inline"
        onChange={(picked) => {
          // iOS keeps its inline calendar open behind a Done button; Android and web close on pick.
          if (Platform.OS !== 'ios') setPicking(null);
          if (picked) onPick(toDateInputValue(picked));
        }}
      />
      {Platform.OS === 'ios' ? (
        <Button label={t('common.done')} onPress={() => setPicking(null)} variant="ghost" size="sm" />
      ) : null}
    </>
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <BillReader want="payment_plan" expenseId={null} currencyCode={currencyCode} onRead={applyDocument} />

        <Text style={styles.label}>{t('servicePlans.service')}</Text>
        <View style={styles.chips}>
          {SERVICE_KINDS.map((k) => (
            <FormChip key={k} role="radio" label={t(serviceLabelKey(k))} selected={service === k} onPress={() => setService(k)} />
          ))}
        </View>

        <Text style={styles.label}>{t('servicePlans.name')}</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={t(serviceLabelKey(service))}
          placeholderTextColor={theme.colors.textTertiary}
          maxLength={INSTALLMENT_NAME_MAX}
          accessibilityLabel={t('servicePlans.name')}
        />

        <Text style={styles.label}>{t('utilities.reading.property')}</Text>
        <TextInput
          style={styles.input}
          value={property}
          onChangeText={setProperty}
          placeholder={t('utilities.reading.propertyPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          maxLength={60}
          accessibilityLabel={t('utilities.reading.property')}
        />

        <Text style={styles.label}>{t('servicePlans.payments')}</Text>
        {rows.length === 0 ? (
          <View style={styles.box}>
            <Text style={styles.hint}>{t('servicePlans.evenHint')}</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                value={even.amount}
                onChangeText={(amount) => setEven((v) => ({ ...v, amount }))}
                placeholder={t('servicePlans.amount')}
                placeholderTextColor={theme.colors.textTertiary}
                keyboardType="decimal-pad"
                accessibilityLabel={t('servicePlans.amount')}
              />
              <TextInput
                style={[styles.input, styles.count]}
                value={even.count}
                onChangeText={(count) => setEven((v) => ({ ...v, count }))}
                keyboardType="number-pad"
                maxLength={3}
                accessibilityLabel={t('servicePlans.count')}
              />
              <Text style={styles.hint}>{t('servicePlans.count')}</Text>
            </View>
            <Pressable style={[styles.input, styles.date]} onPress={() => setPicking('first')} accessibilityRole="button">
              <Ionicons name="calendar-outline" size={18} color={theme.colors.textSecondary} />
              <Text style={styles.value}>{`${t('servicePlans.firstDate')}: ${formatPlanDate(even.first, locale)}`}</Text>
            </Pressable>
            {picking === 'first' ? datePicker(even.first, (first) => setEven((v) => ({ ...v, first }))) : null}
            <Button
              label={t('servicePlans.fill')}
              variant="secondary"
              size="sm"
              disabled={!evenValid}
              onPress={() => setRows(evenRows(evenAmount, evenCount, even.first, today))}
            />
          </View>
        ) : (
          <>
            {rows.map((r, i) => (
              <View key={r.key}>
                <View style={styles.row}>
                  <Pressable
                    onPress={() => setRow(r.key, { paid: !r.paid })}
                    hitSlop={8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: r.paid }}
                    accessibilityLabel={`${t('servicePlans.alreadyPaid')}: ${i + 1}`}
                  >
                    <Ionicons
                      name={r.paid ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={r.paid ? theme.colors.success : theme.colors.textTertiary}
                    />
                  </Pressable>
                  <Pressable
                    style={[styles.input, styles.date, styles.flex]}
                    onPress={() => setPicking(r.key)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.value}>{formatPlanDate(r.dueDate, locale)}</Text>
                  </Pressable>
                  <TextInput
                    style={[styles.input, styles.amount]}
                    value={r.amount}
                    onChangeText={(amount) => setRow(r.key, { amount })}
                    keyboardType="decimal-pad"
                    accessibilityLabel={t('installments.edit.amount', { seq: i + 1 })}
                  />
                  <Pressable
                    onPress={() => setRows((list) => list.filter((x) => x.key !== r.key))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('servicePlans.removePayment')} ${i + 1}`}
                  >
                    <Ionicons name="close-circle" size={20} color={theme.colors.textTertiary} />
                  </Pressable>
                </View>
                {picking === r.key
                  ? datePicker(r.dueDate, (dueDate) => setRow(r.key, { dueDate, paid: dueDate < today }))
                  : null}
              </View>
            ))}
            <View style={styles.totalRow}>
              <Text style={styles.total}>{t('servicePlans.total', { amount: formatCurrency(cents / 100, currencyCode) })}</Text>
              {rows.length < INSTALLMENT_MAX_PAYMENTS ? (
                <Button
                  label={t('servicePlans.addPayment')}
                  icon="add"
                  variant="ghost"
                  size="sm"
                  onPress={() => setRows((list) => addRow(list, today))}
                />
              ) : null}
            </View>
            <Text style={styles.hint}>{t('servicePlans.paidNote')}</Text>
          </>
        )}

        <Text style={styles.label}>{t('installments.form.currency')}</Text>
        <View style={styles.chips}>
          {SUPPORTED_CURRENCIES.map((c) => (
            <FormChip key={c.code} role="radio" label={c.code} selected={currencyCode === c.code} onPress={() => setCurrencyCode(c.code)} />
          ))}
        </View>

        <Text style={styles.label}>{t('installments.form.category')}</Text>
        <View style={styles.chips}>
          <FormChip role="radio" label={t('installments.form.noCategory')} selected={categoryId === null} onPress={() => setPickedCategory(null)} />
          {expenseCategories.map((c) => (
            <FormChip key={c.id} role="radio" label={c.name} selected={categoryId === c.id} onPress={() => setPickedCategory(c.id)} />
          ))}
        </View>

        {series.length > 0 ? (
          <View style={styles.box}>
            <Text style={styles.value}>{t('servicePlans.repeats')}</Text>
            <View style={styles.chips}>
              {series.map((s) => (
                <FormChip
                  key={s.id}
                  role="checkbox"
                  icon="stop-circle-outline"
                  label={`${s.merchant || s.description || ''} · ${formatCurrency(s.amount, s.currencyCode)}`}
                  selected={replaced.includes(s.id)}
                  onPress={() =>
                    setReplaced((ids) => (ids.includes(s.id) ? ids.filter((id) => id !== s.id) : [...ids, s.id]))
                  }
                />
              ))}
            </View>
          </View>
        ) : null}
        <Text style={[styles.hint, styles.last]}>{t('servicePlans.hint')}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('servicePlans.create')}
          onPress={() => void submit()}
          loading={saving}
          disabled={saving || rows.length === 0}
          icon="checkmark"
        />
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
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  last: { marginTop: theme.spacing[4] },
  input: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    minWidth: 0,
  },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  box: {
    gap: theme.spacing[3],
    marginTop: theme.spacing[2],
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2], marginBottom: theme.spacing[2] },
  date: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  value: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flexShrink: 1 },
  amount: { width: 104, textAlign: 'right' as const },
  count: { width: 64, textAlign: 'center' as const },
  totalRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: theme.spacing[2],
  },
  total: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  footer: {
    padding: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    backgroundColor: theme.colors.background,
  },
});
