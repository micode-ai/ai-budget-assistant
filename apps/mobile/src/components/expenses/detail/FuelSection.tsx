import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Expense } from '@budget/shared-types';
import { showAlert } from '@/utils/alert';
import { SheetDialog } from '@/components/SheetDialog';
import { FormChip } from '@/components/shared/FormChip';
import { useVehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import type { LinkSaveResult } from '@/hooks/useExpenseLink';
import { formatKm, fuelUnitKey } from '@/features/vehicles/vehicleDisplay';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { VehicleCostFields } from './CostFields';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

const SHEET_TITLE_ID = 'fuel-sheet-title';

/**
 * The expense screen's Fill-up section (ABA-796): litres, odometer and the
 * full-tank flag that turn a fuel expense into data for Settings → Vehicles.
 *
 * Drawn only when the account has a vehicle (or this expense already carries
 * a fill-up), so nobody without a car sees it. Online only — the fuel log has
 * no SQLite mirror; an expense the server has not received yet cannot carry
 * one, and saving says so. The server resolves the device id or the PK.
 */
export function FuelSection({ expense, canEdit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const draft = useVehicleCostDraft(expense);
  const { fuelLog, cost, vehicles, linkedVehicleId } = draft;
  const [sheetVisible, setSheetVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (vehicles.length === 0 && !fuelLog && !cost) return null;
  if (!fuelLog && !cost && !canEdit) return null;

  const vehicle = linkedVehicleId ? vehicles.find((v) => v.id === linkedVehicleId) : undefined;
  const unit = t(fuelUnitKey(vehicle?.fuelType ?? 'petrol'));
  const canSave = !!draft.vehicleId && !isSaving && !draft.invalidMessage;

  const open = () => {
    draft.reset();
    if (!linkedVehicleId) draft.pick(vehicles[0]?.id ?? null);
    setSheetVisible(true);
  };

  const run = async (write: () => Promise<LinkSaveResult>) => {
    if (isSaving) return;
    setIsSaving(true);
    const result = await write();
    setIsSaving(false);
    if (!result.ok) {
      showAlert(t('common.error'), result.message);
      return;
    }
    setSheetVisible(false);
    result.after?.();
  };

  const summary = cost
    ? [vehicle?.name, t(`vehicles.kind_${cost.kind}`)].filter(Boolean).join(' · ')
    : fuelLog
    ? [
        vehicle?.name,
        `${Number(fuelLog.liters).toLocaleString(locale)} ${unit}`,
        fuelLog.odometerKm != null ? `${formatKm(fuelLog.odometerKm, locale)} km` : null,
        fuelLog.isFullTank ? t('vehicles.fullTank') : t('vehicles.partial'),
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="speedometer-outline" size={18} color={theme.colors.textSecondary} />
        <Text style={styles.title}>{t('vehicles.carSection')}</Text>
      </View>
      {summary ? (
        <TouchableOpacity activeOpacity={canEdit ? 0.7 : 1} onPress={canEdit ? open : undefined}>
          <Text style={styles.summary}>{summary}</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={open} accessibilityRole="button">
          <Text style={styles.link}>{t('vehicles.markAsCarCost')}</Text>
        </TouchableOpacity>
      )}

      <SheetDialog
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        titleId={SHEET_TITLE_ID}
        keyboardAvoiding
        padBottom={theme.spacing[4]}
        insetFloor={theme.spacing[6]}
      >
        <Text nativeID={SHEET_TITLE_ID} style={styles.modalTitle}>
          {t('vehicles.carSection')}
        </Text>
        {vehicles.length > 1 && (
          <View style={styles.chips}>
            {vehicles.map((v) => (
              <FormChip
                key={v.id}
                role="radio"
                label={v.name}
                selected={draft.vehicleId === v.id}
                onPress={() => draft.pick(v.id)}
              />
            ))}
          </View>
        )}
        <View style={styles.fields}>
          <VehicleCostFields draft={draft} />
        </View>
        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setSheetVisible(false)}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            onPress={() => run(draft.save)}
            disabled={!canSave}
          >
            <Text style={styles.saveText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
        {(fuelLog || cost) && (
          <TouchableOpacity style={styles.deleteRow} onPress={() => run(draft.remove)} accessibilityRole="button">
            <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
            <Text style={styles.deleteText}>{t('vehicles.removeCarCost')}</Text>
          </TouchableOpacity>
        )}
      </SheetDialog>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    ...theme.shadows.sm,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  title: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary },
  summary: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  modalTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, marginBottom: theme.spacing[4] },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  fields: { marginBottom: theme.spacing[4] },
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
  deleteRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  deleteText: { ...theme.textStyles.bodyMedium, color: theme.colors.danger },
});
