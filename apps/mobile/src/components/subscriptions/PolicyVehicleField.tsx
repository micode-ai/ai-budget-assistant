import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import { useVehicles } from '@/features/vehicles/useVehicles';
import { dayKey } from '@/features/vehicles/vehicleRenewals';
import { parseDay } from '@/features/vehicles/vehicleDisplay';
import { isValidDateInput } from '@/features/subscriptions/insurancePolicies';
import { getIntlLocale } from '@/i18n';

interface Props {
  value: string;
  onChange: (vehicleId: string) => void;
  /** The renewal day the form gives the policy, '' when it has none. */
  renewalDate: string;
  canEdit: boolean;
}

/**
 * The vehicle a car policy insures. Says what linking changes: the policy's date wins over the one
 * on the vehicle, and without a date the vehicle's own reminder stays.
 */
export function PolicyVehicleField({ value, onChange, renewalDate, canEdit }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const { allVehicles } = useVehicles();
  // An archived vehicle shows only while this policy is still linked to it.
  const vehicles = allVehicles.filter((v) => !v.archivedAt || v.id === value);
  if (vehicles.length === 0) return null;

  const vehicle = vehicles.find((v) => v.id === value);
  const vehicleDay = dayKey(vehicle?.nextInsuranceDate);
  const hasDate = isValidDateInput(renewalDate);
  const note = !vehicle
    ? t('insurance.vehicleHint')
    : !hasDate
      ? t('insurance.vehicleNeedsDate')
      : vehicleDay && vehicleDay !== renewalDate
        ? t('insurance.vehicleReplacesDate', {
            vehicle: vehicle.name,
            date: new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(
              parseDay(vehicleDay),
            ),
          })
        : t('insurance.vehicleHint');

  return (
    <View style={styles.section}>
      <Text style={styles.label}>{t('insurance.fieldVehicle')}</Text>
      <View style={styles.chips}>
        {[{ id: '', name: t('insurance.noVehicle') }, ...vehicles].map((v) => {
          const selected = value === v.id;
          return (
            <TouchableOpacity
              key={v.id || 'none'}
              style={[styles.chip, selected && styles.chipActive]}
              onPress={() => onChange(v.id)}
              disabled={!canEdit}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextActive]}>{v.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  section: { gap: theme.spacing[2] },
  label: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  chip: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  chipTextActive: { color: theme.colors.textInverse },
  note: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
});
