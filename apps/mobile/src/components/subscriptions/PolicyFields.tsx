import React from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PolicyType } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { CategoryPickerField } from '@/components/categories/CategoryPickerField';
import { PolicyVehicleField } from './PolicyVehicleField';
import { POLICY_TYPES } from '@/features/subscriptions/insurancePolicies';

interface Props {
  type: PolicyType;
  onTypeChange: (type: PolicyType) => void;
  number: string;
  onNumberChange: (value: string) => void;
  /** A yearly premium renews on its payment date, so the separate date is asked only otherwise. */
  showRenewalDate: boolean;
  renewalDate: string;
  onRenewalDateChange: (value: string) => void;
  categoryId: string;
  onCategoryChange: (id: string) => void;
  vehicleId: string;
  onVehicleChange: (id: string) => void;
  /** The renewal day the form currently gives the policy (YYYY-MM-DD), '' when it has none. */
  effectiveRenewalDate: string;
  canEdit: boolean;
}

/** The insurance-only part of the add and edit subscription forms. */
export function PolicyFields(props: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { canEdit } = props;

  return (
    <>
      <View style={styles.section}>
        <Text style={styles.label}>{t('insurance.fieldType')}</Text>
        <View style={styles.chips}>
          {POLICY_TYPES.map((type) => {
            const selected = props.type === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.chip, selected && styles.chipActive]}
                onPress={() => props.onTypeChange(type)}
                disabled={!canEdit}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                  {t(`insurance.types.${type}`)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>{t('insurance.fieldPolicyNumber')}</Text>
        <TextInput
          style={styles.input}
          value={props.number}
          onChangeText={props.onNumberChange}
          editable={canEdit}
          maxLength={100}
          autoCapitalize="characters"
        />
      </View>

      {props.type === 'car' && (
        <PolicyVehicleField
          value={props.vehicleId}
          onChange={props.onVehicleChange}
          renewalDate={props.effectiveRenewalDate}
          canEdit={canEdit}
        />
      )}

      {props.showRenewalDate && (
        <View style={styles.section}>
          <Text style={styles.label}>{t('insurance.fieldRenewal')}</Text>
          <TextInput
            style={styles.input}
            value={props.renewalDate}
            onChangeText={props.onRenewalDateChange}
            editable={canEdit}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.colors.textTertiary}
          />
        </View>
      )}

      {canEdit && (
        <CategoryPickerField
          type="expense"
          label={t('insurance.fieldCategory')}
          value={props.categoryId}
          onChange={props.onCategoryChange}
        />
      )}

      <Text style={styles.note}>{t('insurance.autoRecordNote')}</Text>
    </>
  );
}

const createStyles = (theme: Theme) => ({
  section: { gap: theme.spacing[2] },
  label: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
  },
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
