import { useState, type ReactNode } from 'react';
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency, formatDate, SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import type { Currency, Expense } from '@budget/shared-types';
import { DatePicker } from '@/components/DatePicker';
import { MerchantInput } from '@/components/MerchantInput';
import { CategoryPickerField } from '@/components/categories/CategoryPickerField';
import { RecurringExpenseFields } from '@/components/expenses/RecurringExpenseFields';
import { FormChip } from '@/components/shared/FormChip';
import { FormRow } from '@/components/shared/FormRow';
import { requestLocationPick } from '@/features/expenses/locationDraft';
import type { ExpenseChildSelection } from '@/hooks/useExpenseChildSelection';
import type { PetCostDraft } from '@/hooks/usePetCostDraft';
import type { RecurringExpenseFieldsState } from '@/hooks/useRecurringExpenseFields';
import type { UtilityReadingDraft } from '@/hooks/useUtilityReadingDraft';
import type { VehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { ConcernsBlock } from './ConcernsBlock';
import { UtilityReadingFields } from './CostFields';

export type EditLocation = NonNullable<Expense['location']> | null;

interface Props {
  expense: Expense;
  /** A group's share row: amount, currency and date follow the group and are read-only. */
  mirrorOwned: boolean;
  amount: string;
  onAmountChange: (v: string) => void;
  currencyCode: Currency;
  onCurrencyChange: (v: Currency) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
  merchant: string;
  onMerchantChange: (v: string) => void;
  date: Date;
  onDateChange: (v: Date) => void;
  categoryId: string;
  onCategoryChange: (v: string) => void;
  projectId: string | null;
  onProjectChange: (v: string | null) => void;
  location: EditLocation;
  onLocationChange: (v: EditLocation) => void;
  childSelection: ExpenseChildSelection;
  pet: PetCostDraft;
  car: VehicleCostDraft;
  reading: UtilityReadingDraft;
  recurring: RecurringExpenseFieldsState;
  canRepeat: boolean;
  /** Reveals the host's documents card. Absent = already shown, or not offered. */
  onAddDocument?: () => void;
  /** The trip split picker, on trip accounts. */
  tripSplit?: ReactNode;
}

/**
 * The expense edit form (ABA-1081), hosted by `ExpenseDetailsCard` on the phone screen and in the
 * desktop dialog: the amount, one card of plain rows, one "Concerns" block, and an "Add" row for
 * whatever this expense does not have yet. Purely a view over the card's drafts — nothing in it
 * writes, so the form's Cancel undoes all of it. (Documents are the exception: a file uploads when
 * it is picked, and the card asks before deleting one.)
 */
export function ExpenseEditForm(props: Props) {
  const { expense, mirrorOwned, location, onLocationChange, reading, recurring } = props;
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showCurrencies, setShowCurrencies] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const openLocation = () => {
    requestLocationPick({ expenseId: expense.id, initial: location, onPick: onLocationChange });
    router.push({ pathname: '/expense/location', params: { id: expense.id, draft: '1' } });
  };

  const canAddReading = !reading.isOpen && reading.status === 'ready';
  const canAddRepeat = props.canRepeat && !recurring.isRecurring;
  const dateText = formatDate(props.date, undefined, getIntlLocale());

  return (
    <View style={styles.form}>
      <View style={styles.card}>
        <View style={styles.amountRow}>
          <Text style={styles.amountLabel}>{t('expenseDetail.amount')}</Text>
          {mirrorOwned ? (
            <Text style={styles.readOnlyAmount}>
              {formatCurrency(expense.amount, expense.currencyCode)} · {t('groupBudget.followsGroup')}
            </Text>
          ) : (
            <>
              <TextInput
                style={styles.amountInput}
                value={props.amount}
                onChangeText={props.onAmountChange}
                keyboardType="decimal-pad"
                accessibilityLabel={t('expenseDetail.amount')}
              />
              <TouchableOpacity
                style={styles.currency}
                onPress={() => setShowCurrencies((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={`${t('expenseDetail.currency')}: ${props.currencyCode}`}
              >
                <Text style={styles.currencyText}>{props.currencyCode}</Text>
                <Ionicons
                  name={showCurrencies ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </>
          )}
        </View>
        {showCurrencies && (
          <View style={styles.currencyChips}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <FormChip
                key={c.code}
                role="radio"
                label={`${c.symbol} ${c.code}`}
                selected={props.currencyCode === c.code}
                onPress={() => {
                  props.onCurrencyChange(c.code as Currency);
                  setShowCurrencies(false);
                }}
              />
            ))}
          </View>
        )}
      </View>

      {props.tripSplit && <View style={[styles.card, styles.padded]}>{props.tripSplit}</View>}

      <View style={styles.card}>
        <FormRow icon="reorder-three-outline" label={t('expenseDetail.description')}>
          <TextInput
            style={styles.rowInput}
            value={props.description}
            onChangeText={props.onDescriptionChange}
            placeholder={t('expenseDetail.noDescription')}
            placeholderTextColor={theme.colors.textTertiary}
            accessibilityLabel={t('expenseDetail.description')}
          />
        </FormRow>
        <FormRow icon="storefront-outline" label={t('expenses.merchant')}>
          <MerchantInput compact value={props.merchant} onChangeText={props.onMerchantChange} />
        </FormRow>
        <FormRow
          icon="calendar-outline"
          label={t('expenseDetail.date')}
          onPress={mirrorOwned ? undefined : () => setShowDatePicker(true)}
        >
          <Text style={styles.rowValue}>{dateText}</Text>
        </FormRow>
        {showDatePicker && (
          <DatePicker
            value={props.date}
            onChange={(d) => {
              setShowDatePicker(Platform.OS === 'ios');
              if (d) props.onDateChange(d);
            }}
          />
        )}
        <CategoryPickerField
          asRow
          type="expense"
          label={t('expenseDetail.category')}
          value={props.categoryId}
          onChange={props.onCategoryChange}
          allowCreate={false}
        />
      </View>

      <ConcernsBlock
        childSelection={props.childSelection}
        pet={props.pet}
        car={props.car}
        projectId={props.projectId}
        onProjectChange={props.onProjectChange}
      />

      {location && (
        <View style={[styles.card, styles.locationCard]}>
          <View style={styles.locationRow}>
            <FormRow icon="location-outline" label={t('location.title')} onPress={openLocation} isLast>
              <Text style={styles.rowValue} numberOfLines={1}>
                {location.name || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`}
              </Text>
            </FormRow>
          </View>
          <RemoveButton onPress={() => onLocationChange(null)} />
        </View>
      )}

      {reading.isOpen && (
        <View style={[styles.card, styles.padded]}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{t('utilities.reading.title')}</Text>
            <RemoveButton onPress={() => reading.setOpen(false)} />
          </View>
          <UtilityReadingFields draft={reading} />
        </View>
      )}

      {props.canRepeat && recurring.isRecurring && (
        <View style={[styles.card, styles.padded]}>
          <RecurringExpenseFields {...recurring} firstDate={props.date} />
        </View>
      )}

      {(!location || canAddReading || canAddRepeat || props.onAddDocument) && (
        <View style={[styles.card, styles.padded]}>
          <Text style={styles.cardTitle}>{t('expenseDetail.addMore')}</Text>
          <View style={styles.chips}>
            {!location && <FormChip icon="location-outline" label={t('location.title')} onPress={openLocation} />}
            {canAddReading && (
              <FormChip icon="flash-outline" label={t('utilities.consumption')} onPress={() => reading.setOpen(true)} />
            )}
            {canAddRepeat && (
              <FormChip
                icon="repeat-outline"
                label={t('recurring.repeat')}
                onPress={() => recurring.setIsRecurring(true)}
              />
            )}
            {props.onAddDocument && (
              <FormChip
                icon="document-attach-outline"
                label={t('expenseDocuments.title')}
                onPress={props.onAddDocument}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function RemoveButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <TouchableOpacity
      style={styles.remove}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('common.delete')}
    >
      <Ionicons name="close" size={18} color={theme.colors.textSecondary} />
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  form: { gap: theme.spacing[3.5], marginBottom: theme.spacing[4] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    paddingHorizontal: theme.spacing[4],
    ...theme.shadows.sm,
  },
  padded: { paddingVertical: theme.spacing[4], gap: theme.spacing[3] },
  amountRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3], minHeight: 68 },
  amountLabel: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  amountInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: theme.spacing[2],
    textAlign: 'right' as const,
    fontFamily: fontFamilies.bold,
    fontSize: 28,
    color: theme.colors.textPrimary,
  },
  readOnlyAmount: {
    ...theme.textStyles.bodyMedium,
    flex: 1,
    textAlign: 'right' as const,
    color: theme.colors.textPrimary,
  },
  currency: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    minHeight: 44,
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  currencyText: { fontFamily: fontFamilies.semiBold, fontSize: 14, color: theme.colors.textPrimary },
  currencyChips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    paddingBottom: theme.spacing[4],
  },
  rowInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: theme.spacing[3],
    textAlign: 'right' as const,
    fontFamily: fontFamilies.medium,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  rowValue: {
    ...theme.textStyles.bodyMedium,
    flex: 1,
    textAlign: 'right' as const,
    color: theme.colors.textPrimary,
  },
  locationCard: { flexDirection: 'row' as const, alignItems: 'center' as const },
  locationRow: { flex: 1, minWidth: 0 },
  cardHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  cardTitle: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  remove: { width: 44, height: 44, marginRight: -theme.spacing[3], alignItems: 'center' as const, justifyContent: 'center' as const },
});
