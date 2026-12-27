import React, { useState } from 'react';
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { ArchiveVehicleRequest, Vehicle } from '@budget/shared-types';
import { DatePicker } from '@/components/DatePicker';
import { useAuthStore } from '@/stores/authStore';
import { parseDay, parseSalePrice } from '@/features/vehicles/vehicleDisplay';
import { toDateInputValue } from '@/utils/dateInput';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  vehicle: Vehicle;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (sale: ArchiveVehicleRequest) => void;
}

/**
 * Archiving a car, or correcting its sale afterwards: an optional sale date and
 * price. Both may stay empty — a scrapped or given-away car has neither.
 */
export function VehicleSaleForm({ vehicle, isSaving, onCancel, onSubmit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const userCurrency = useAuthStore((s) => s.user?.currencyCode) ?? 'USD';
  const currency = vehicle.saleCurrencyCode ?? userCurrency;
  const [day, setDay] = useState<string | null>(vehicle.soldAt ? vehicle.soldAt.slice(0, 10) : null);
  const [price, setPrice] = useState(vehicle.salePrice != null ? String(Number(vehicle.salePrice)) : '');
  const [picking, setPicking] = useState(false);
  const parsed = parseSalePrice(price);
  const disabled = isSaving || parsed === undefined;
  const format = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <View>
      {!vehicle.archivedAt && <Text style={styles.message}>{t('vehicles.archiveMessage')}</Text>}

      <Text style={styles.label}>{t('vehicles.saleDate')}</Text>
      <View style={styles.dateRow}>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setPicking((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('vehicles.saleDate')}
        >
          <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
          <Text style={day ? styles.dateText : styles.datePlaceholder}>
            {day ? format.format(parseDay(day)) : t('vehicles.saleDateNone')}
          </Text>
        </TouchableOpacity>
        {!!day && (
          <TouchableOpacity
            onPress={() => {
              setDay(null);
              setPicking(false);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('vehicles.clearDate')}
          >
            <Ionicons name="close-circle" size={20} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>
      {picking && (
        <DatePicker
          value={day ? parseDay(day) : new Date()}
          maximumDate={new Date()}
          onChange={(picked) => {
            // `=== 'ios'` (not `!== 'android'`) so web closes on pick/dismiss too.
            if (Platform.OS !== 'ios') setPicking(false);
            if (picked) setDay(toDateInputValue(picked));
          }}
        />
      )}

      <Text style={styles.label}>{t('vehicles.salePrice', { currency })}</Text>
      <TextInput
        style={styles.input}
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
        accessibilityLabel={t('vehicles.salePrice', { currency })}
      />
      {parsed === undefined && <Text style={styles.error}>{t('vehicles.salePriceInvalid')}</Text>}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>{t('common.cancel')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveButton, disabled && styles.saveButtonDisabled]}
          disabled={disabled}
          onPress={() => {
            if (parsed === undefined) return;
            onSubmit({ soldAt: day, salePrice: parsed, saleCurrencyCode: parsed === null ? null : currency });
          }}
        >
          <Text style={styles.saveText}>{vehicle.archivedAt ? t('common.save') : t('vehicles.archive')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  message: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginBottom: theme.spacing[4] },
  label: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[2] },
  dateRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[4],
  },
  dateButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
  },
  dateText: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  datePlaceholder: { ...theme.textStyles.body, color: theme.colors.textTertiary },
  input: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  error: { ...theme.textStyles.caption, color: theme.colors.danger, marginBottom: theme.spacing[3] },
  actions: { flexDirection: 'row' as const, gap: theme.spacing[3] },
  cancelButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cancelText: { fontSize: 16, fontFamily: fontFamilies.medium, color: theme.colors.textSecondary },
  saveButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveText: { fontSize: 16, fontFamily: fontFamilies.semiBold, color: theme.colors.textInverse },
});
