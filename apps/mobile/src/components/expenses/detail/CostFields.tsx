import { View, Text, TextInput, Switch } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { UtilityDocumentReading } from '@budget/shared-types';
import { FormChip } from '@/components/shared/FormChip';
import { PET_KINDS } from '@/features/pets/petDisplay';
import { fuelUnitKey } from '@/features/vehicles/vehicleDisplay';
import type { PetCostDraft } from '@/hooks/usePetCostDraft';
import {
  UTILITY_KINDS,
  UTILITY_UNITS,
  UTILITY_UNIT_LABEL,
  type UtilityReadingDraft,
} from '@/hooks/useUtilityReadingDraft';
import { CAR_COST_KINDS, type VehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import { BillPeriodFields } from '@/components/utilities/BillPeriodFields';
import { BillReader } from '@/components/utilities/BillReader';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

/**
 * The fields of an expense's car cost, pet cost and utility reading. Each is hosted twice — by its
 * own sheet on the expense screen and inline by the edit form — so the two cannot drift apart.
 */

export function PetKindFields({ draft }: { draft: PetCostDraft }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.group}>
      <Text style={styles.fieldLabel}>{t('pets.kindLabel')}</Text>
      <View style={styles.chips}>
        {PET_KINDS.map((k) => (
          <FormChip
            key={k}
            role="radio"
            label={t(`pets.kind_${k}`)}
            selected={draft.kind === k}
            onPress={() => draft.pickKind(k)}
          />
        ))}
      </View>
    </View>
  );
}

export function VehicleCostFields({ draft }: { draft: VehicleCostDraft }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const fuelType = draft.vehicles.find((v) => v.id === draft.vehicleId)?.fuelType ?? 'petrol';
  const amountLabel = t('vehicles.amountLabel', { unit: t(fuelUnitKey(fuelType)) });
  return (
    <View style={styles.group}>
      <View style={styles.chips}>
        {CAR_COST_KINDS.map((k) => (
          <FormChip
            key={k}
            role="radio"
            label={t(`vehicles.kind_${k}`)}
            selected={draft.kind === k}
            onPress={() => draft.pickKind(k)}
          />
        ))}
      </View>
      {draft.kind === 'fuel' && (
        <>
          <View>
            <Text style={styles.fieldLabel}>{amountLabel}</Text>
            <TextInput
              style={styles.input}
              value={draft.liters}
              onChangeText={draft.setLiters}
              keyboardType="decimal-pad"
              placeholder="40,5"
              placeholderTextColor={theme.colors.textTertiary}
              accessibilityLabel={amountLabel}
            />
            <Text style={styles.hint}>{t('vehicles.fuelOptionalHint')}</Text>
          </View>
          <View>
            <Text style={styles.fieldLabel}>{t('vehicles.odometer')}</Text>
            <TextInput
              style={styles.input}
              value={draft.odometer}
              onChangeText={draft.setOdometer}
              keyboardType="number-pad"
              placeholder="123456"
              placeholderTextColor={theme.colors.textTertiary}
              accessibilityLabel={t('vehicles.odometer')}
            />
          </View>
          {draft.invalidMessage && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {draft.invalidMessage}
            </Text>
          )}
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchLabel}>{t('vehicles.fullTank')}</Text>
              <Text style={styles.hint}>{t('vehicles.fullTankHint')}</Text>
            </View>
            <Switch
              value={draft.fullTank}
              onValueChange={draft.setFullTank}
              trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              accessibilityLabel={t('vehicles.fullTank')}
            />
          </View>
        </>
      )}
    </View>
  );
}

interface UtilityReadingFieldsProps {
  draft: UtilityReadingDraft;
  /** The expense's currency: a fixed part read in another one is dropped. */
  currencyCode: string;
  /** Lets the host fill what the bill also shows (the amount, the seller). */
  onBill?: (doc: UtilityDocumentReading) => void;
}

export function UtilityReadingFields({ draft, currencyCode, onBill }: UtilityReadingFieldsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.group}>
      <BillReader
        expenseId={draft.expenseId}
        currencyCode={currencyCode}
        onRead={(doc) => {
          draft.applyDocument(doc, currencyCode);
          onBill?.(doc);
        }}
      />
      <View style={styles.chips}>
        {UTILITY_KINDS.map((k) => (
          <FormChip
            key={k}
            role="radio"
            label={t(`utilities.kinds.${k}`)}
            selected={draft.kind === k}
            onPress={() => draft.pickKind(k)}
          />
        ))}
      </View>
      <View>
        <Text style={styles.fieldLabel}>{t('utilities.consumption')}</Text>
        <TextInput
          style={styles.input}
          value={draft.consumption}
          onChangeText={draft.setConsumption}
          keyboardType="decimal-pad"
          placeholder="250"
          placeholderTextColor={theme.colors.textTertiary}
          accessibilityLabel={t('utilities.consumption')}
        />
      </View>
      <View style={styles.chips}>
        {UTILITY_UNITS.map((u) => (
          <FormChip
            key={u}
            role="radio"
            label={UTILITY_UNIT_LABEL[u]}
            selected={draft.unit === u}
            onPress={() => draft.setUnit(u)}
          />
        ))}
      </View>
      <View>
        <Text style={styles.fieldLabel}>{t('utilities.reading.property')}</Text>
        <TextInput
          style={styles.input}
          value={draft.property}
          onChangeText={draft.setProperty}
          maxLength={60}
          placeholder={t('utilities.reading.propertyPlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          accessibilityLabel={t('utilities.reading.property')}
        />
      </View>
      <BillPeriodFields draft={draft} />
      <View>
        <Text style={styles.fieldLabel}>{t('utilities.reading.fixedCost', { currency: currencyCode })}</Text>
        <TextInput
          style={styles.input}
          value={draft.fixedCost}
          onChangeText={draft.setFixedCost}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={theme.colors.textTertiary}
          accessibilityLabel={t('utilities.reading.fixedCost', { currency: currencyCode })}
        />
        <Text style={styles.hint}>{t('utilities.reading.fixedCostHint')}</Text>
      </View>
      {draft.invalidMessage && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {draft.invalidMessage}
        </Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  group: { gap: theme.spacing[3] },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  fieldLabel: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[1.5] },
  input: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[3],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  hint: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: theme.spacing[1] },
  error: { ...theme.textStyles.caption, color: theme.colors.danger, marginTop: theme.spacing[1] },
  switchRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3] },
  switchText: { flex: 1, minWidth: 0 },
  switchLabel: { ...theme.textStyles.body, color: theme.colors.textPrimary },
});
