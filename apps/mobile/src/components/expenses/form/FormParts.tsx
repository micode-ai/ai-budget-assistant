import { useState, type ReactNode } from 'react';
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatDate, SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import type { Currency, Expense } from '@budget/shared-types';
import { DatePicker } from '@/components/DatePicker';
import { MerchantInput } from '@/components/MerchantInput';
import { FormChip } from '@/components/shared/FormChip';
import { FormRow } from '@/components/shared/FormRow';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { LocationPickerSheet } from './LocationPickerSheet';

/** The parts the create form and the edit form are both built from (ABA-1081, ABA-1082). */

export type FormPlace = NonNullable<Expense['location']>;

/** A titled card; `onRemove` puts the whole thing back into the "Add" row. */
export function FormCard({ title, onRemove, children }: { title?: string; onRemove?: () => void; children: ReactNode }) {
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.card, styles.padded]}>
      {title && (
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{title}</Text>
          {onRemove && <RemoveButton onPress={onRemove} />}
        </View>
      )}
      {children}
    </View>
  );
}

interface AmountCardProps {
  amount: string;
  onAmountChange: (v: string) => void;
  currencyCode: Currency;
  onCurrencyChange: (v: Currency) => void;
  autoFocus?: boolean;
  placeholder?: string;
  /** Replaces the inputs with plain text (a group's share row). */
  readOnlyText?: string;
  children?: ReactNode;
}

export function AmountCard(props: AmountCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showCurrencies, setShowCurrencies] = useState(false);
  return (
    <View style={styles.card}>
      <View style={styles.amountRow}>
        <Text style={styles.amountLabel}>{t('expenseDetail.amount')}</Text>
        {props.readOnlyText ? (
          <Text style={styles.rowValue}>{props.readOnlyText}</Text>
        ) : (
          <>
            <TextInput
              style={styles.amountInput}
              value={props.amount}
              onChangeText={props.onAmountChange}
              keyboardType="decimal-pad"
              autoFocus={props.autoFocus}
              placeholder={props.placeholder}
              placeholderTextColor={theme.colors.textDisabled}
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
        <View style={[styles.chips, styles.currencyChips]}>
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
      {props.children}
    </View>
  );
}

interface MainRowsProps {
  description: string;
  onDescriptionChange: (v: string) => void;
  descriptionPlaceholder: string;
  merchant: string;
  onMerchantChange: (v: string) => void;
  date: Date;
  onDateChange: (v: Date) => void;
  dateReadOnly?: boolean;
  /** The category field: a row when editing, the one-tap chips when creating. */
  children: ReactNode;
}

export function MainRowsCard(props: MainRowsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showDatePicker, setShowDatePicker] = useState(false);
  return (
    <View style={styles.card}>
      <FormRow icon="reorder-three-outline" label={t('expenseDetail.description')}>
        <TextInput
          style={styles.rowInput}
          value={props.description}
          onChangeText={props.onDescriptionChange}
          placeholder={props.descriptionPlaceholder}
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
        onPress={props.dateReadOnly ? undefined : () => setShowDatePicker(true)}
      >
        <Text style={styles.rowValue}>{formatDate(props.date, undefined, getIntlLocale())}</Text>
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
      {props.children}
    </View>
  );
}

/** The chosen place as one row; the picker itself is a sheet, so it opens above a desktop dialog. */
export function LocationCard({
  location,
  onChange,
  pickerOpen,
  setPickerOpen,
}: {
  location: FormPlace | null;
  onChange: (v: FormPlace | null) => void;
  pickerOpen: boolean;
  setPickerOpen: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  return (
    <>
      {location && (
        <View style={[styles.card, styles.locationCard]}>
          <View style={styles.locationRow}>
            <FormRow icon="location-outline" label={t('location.title')} onPress={() => setPickerOpen(true)} isLast>
              <Text style={styles.rowValue} numberOfLines={1}>
                {location.name || `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`}
              </Text>
            </FormRow>
          </View>
          <RemoveButton onPress={() => onChange(null)} />
        </View>
      )}
      {pickerOpen && <LocationPickerSheet initial={location} onPick={onChange} onClose={() => setPickerOpen(false)} />}
    </>
  );
}

export interface AddChip {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}

/** What this expense does not have yet, as one row of chips; nothing when it has it all. */
export function AddMoreCard({ chips }: { chips: (AddChip | false | undefined)[] }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const shown = chips.filter((c): c is AddChip => !!c);
  if (shown.length === 0) return null;
  return (
    <FormCard title={t('expenseDetail.addMore')}>
      <View style={styles.chips}>
        {shown.map(({ key, ...chip }) => (
          <FormChip key={key} {...chip} />
        ))}
      </View>
    </FormCard>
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
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    paddingHorizontal: theme.spacing[4],
    ...theme.shadows.sm,
  },
  padded: { paddingVertical: theme.spacing[4], gap: theme.spacing[3] },
  cardHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  cardTitle: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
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
  currencyChips: { paddingBottom: theme.spacing[4] },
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
  remove: {
    width: 44,
    height: 44,
    marginRight: -theme.spacing[3],
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
