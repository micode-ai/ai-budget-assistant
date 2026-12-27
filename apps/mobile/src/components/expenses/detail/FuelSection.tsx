import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Expense, FuelLog, VehicleCostKind, VehicleCostLink } from '@budget/shared-types';
import { api } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { SheetDialog } from '@/components/SheetDialog';
import { reloadVehicles, useVehicles } from '@/features/vehicles/useVehicles';
import {
  expenseDayKey,
  linkedInsurance,
  proposedRenewal,
  renewalFieldForCost,
  todayKey,
} from '@/features/vehicles/vehicleRenewals';
import { parseDay } from '@/features/vehicles/vehicleDisplay';
import { formatKm, fuelUnitKey, readFuelForm } from '@/features/vehicles/vehicleDisplay';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  expense: Expense;
  canEdit: boolean;
}

const SHEET_TITLE_ID = 'fuel-sheet-title';
/** `fuel` is a fill-up (litres, odometer); the rest are other car costs (ABA-803). */
type Kind = 'fuel' | VehicleCostKind;
const KINDS: Kind[] = ['fuel', 'service', 'insurance', 'parking', 'tax', 'other'];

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
  const { allVehicles, accountId } = useVehicles();
  const expenseId = expense.serverId ?? expense.id;

  const [fuelLog, setFuelLog] = useState<FuelLog | null>(null);
  const [cost, setCost] = useState<VehicleCostLink | null>(null);
  const [kind, setKind] = useState<Kind>('fuel');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [liters, setLiters] = useState('');
  const [odometer, setOdometer] = useState('');
  const [fullTank, setFullTank] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFuelLog(null);
    setCost(null);
    api
      .getExpenseFuelLog(expenseId)
      .then((r) => {
        if (cancelled) return;
        setFuelLog(r.fuelLog);
        setCost(r.cost ?? null);
      })
      .catch((err) => {
        // Offline, or an expense the server has not seen yet: no fill-up to show.
        console.warn('Fuel log unavailable', err);
      });
    return () => {
      cancelled = true;
    };
  }, [expenseId]);

  const linkedVehicleId = fuelLog?.vehicleId ?? cost?.vehicleId;
  // An archived vehicle is offered only on the expense that already belongs to it.
  const vehicles = allVehicles.filter((v) => !v.archivedAt || v.id === linkedVehicleId);
  if (vehicles.length === 0 && !fuelLog && !cost) return null;
  if (!fuelLog && !cost && !canEdit) return null;

  const vehicle = linkedVehicleId ? vehicles.find((v) => v.id === linkedVehicleId) : undefined;
  const unit = t(fuelUnitKey(vehicle?.fuelType ?? 'petrol'));
  const fuelForm = readFuelForm(liters, odometer);
  const fuelInvalid = fuelForm.state === 'needsAmount' || fuelForm.state === 'badOdometer';
  const canSave = !!vehicleId && !isSaving && (kind !== 'fuel' || !fuelInvalid);

  const open = () => {
    setKind(cost ? cost.kind : 'fuel');
    setVehicleId(linkedVehicleId ?? vehicles[0]?.id ?? null);
    setLiters(fuelLog ? String(Number(fuelLog.liters)) : '');
    setOdometer(fuelLog?.odometerKm != null ? String(fuelLog.odometerKm) : '');
    setFullTank(fuelLog?.isFullTank ?? true);
    setSheetVisible(true);
  };

  const save = async () => {
    if (!canSave || !vehicleId) return;
    setIsSaving(true);
    try {
      if (kind === 'fuel' && fuelForm.state === 'fillUp') {
        const saved = await api.upsertFuelLog(vehicleId, expenseId, {
          liters: fuelForm.liters,
          odometerKm: fuelForm.odometerKm,
          isFullTank: fullTank,
        });
        setFuelLog(saved);
        setCost(null);
      } else {
        const isNewLink = cost?.vehicleId !== vehicleId || cost?.kind !== kind;
        await api.setVehicleCost(vehicleId, expenseId, kind);
        setCost({ vehicleId, kind, source: null });
        setFuelLog(null);
        if (isNewLink) offerRollForward(vehicleId, kind);
      }
      setSheetVisible(false);
    } catch (e) {
      const status = (e as { status?: number }).status;
      console.warn('[fuel] save failed:', e instanceof Error ? e.message : String(e));
      showAlert(t('common.error'), status === 404 ? t('vehicles.notSyncedYet') : t('vehicles.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * An insurance or service cost was just logged (ABA-829): offer to move the
   * vehicle's next date a year on. Only an offer — the user confirms, and a
   * date already a year out (rolled before) is left alone.
   */
  const offerRollForward = (forVehicleId: string, costKind: VehicleCostKind) => {
    const field = renewalFieldForCost(costKind);
    const target = vehicles.find((v) => v.id === forVehicleId);
    const expenseDay = expenseDayKey(expense.date);
    if (!field || !target || target.archivedAt || !expenseDay) return;
    // A linked policy owns the insurance date; the vehicle's own one is not shown.
    if (costKind === 'insurance' && linkedInsurance(target)) return;
    const next = proposedRenewal(target[field], expenseDay, todayKey());
    if (!next) return;
    const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(parseDay(next));
    showAlert(t('vehicles.rollForwardTitle'), t(`vehicles.rollForward_${costKind}`, { vehicle: target.name, date }), [
      { text: t('vehicles.rollForwardSkip'), style: 'cancel' },
      {
        text: t('vehicles.rollForwardConfirm'),
        onPress: async () => {
          try {
            await api.updateVehicle(forVehicleId, { [field]: next });
            if (accountId) await reloadVehicles(accountId);
          } catch (e) {
            console.warn('[fuel] roll-forward failed:', e instanceof Error ? e.message : String(e));
            showAlert(t('common.error'), t('vehicles.saveFailed'));
          }
        },
      },
    ]);
  };

  const remove = async () => {
    try {
      if (fuelLog) await api.removeFuelLog(expenseId);
      else await api.removeVehicleCost(expenseId);
      setFuelLog(null);
      setCost(null);
      setSheetVisible(false);
    } catch (e) {
      console.warn('[fuel] remove failed:', e instanceof Error ? e.message : String(e));
      showAlert(t('common.error'), t('vehicles.saveFailed'));
    }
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
        <View style={styles.chips}>
          {KINDS.map((k) => (
            <TouchableOpacity
              key={k}
              style={[styles.chip, kind === k && styles.chipSelected]}
              onPress={() => setKind(k)}
              accessibilityRole="radio"
              accessibilityState={{ selected: kind === k }}
            >
              <Text style={[styles.chipText, kind === k && styles.chipTextSelected]}>{t(`vehicles.kind_${k}`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {vehicles.length > 1 && (
          <View style={styles.chips}>
            {vehicles.map((v) => (
              <TouchableOpacity
                key={v.id}
                style={[styles.chip, vehicleId === v.id && styles.chipSelected]}
                onPress={() => setVehicleId(v.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: vehicleId === v.id }}
              >
                <Text style={[styles.chipText, vehicleId === v.id && styles.chipTextSelected]}>{v.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {kind === 'fuel' && (
          <>
        <Text style={styles.fieldLabel}>
          {t('vehicles.amountLabel', {
            unit: t(fuelUnitKey(vehicles.find((v) => v.id === vehicleId)?.fuelType ?? 'petrol')),
          })}
        </Text>
        <TextInput
          style={styles.input}
          value={liters}
          onChangeText={setLiters}
          keyboardType="decimal-pad"
          placeholder="40,5"
          placeholderTextColor={theme.colors.textTertiary}
        />
        <Text style={styles.optionalHint}>{t('vehicles.fuelOptionalHint')}</Text>
        <Text style={styles.fieldLabel}>{t('vehicles.odometer')}</Text>
        <TextInput
          style={styles.input}
          value={odometer}
          onChangeText={setOdometer}
          keyboardType="number-pad"
          placeholder="123456"
          placeholderTextColor={theme.colors.textTertiary}
        />
        {fuelInvalid && (
          <Text style={styles.fieldError} accessibilityLiveRegion="polite">
            {t(fuelForm.state === 'badOdometer' ? 'vehicles.odometerInvalid' : 'vehicles.fuelNeedsAmount')}
          </Text>
        )}
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.switchLabel}>{t('vehicles.fullTank')}</Text>
            <Text style={styles.switchHint}>{t('vehicles.fullTankHint')}</Text>
          </View>
          <Switch
            value={fullTank}
            onValueChange={setFullTank}
            trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
            accessibilityLabel={t('vehicles.fullTank')}
          />
        </View>
          </>
        )}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setSheetVisible(false)}>
            <Text style={styles.cancelText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
            onPress={save}
            disabled={!canSave}
          >
            <Text style={styles.saveText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
        {(fuelLog || cost) && (
          <TouchableOpacity style={styles.deleteRow} onPress={remove} accessibilityRole="button">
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
  fieldLabel: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[2] },
  input: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  chip: {
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  chipTextSelected: { color: theme.colors.textInverse },
  optionalHint: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: -theme.spacing[2], marginBottom: theme.spacing[3] },
  fieldError: { ...theme.textStyles.caption, color: theme.colors.danger, marginTop: -theme.spacing[2], marginBottom: theme.spacing[3] },
  switchRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[6],
  },
  switchText: { flex: 1, minWidth: 0 },
  switchLabel: { ...theme.textStyles.body, color: theme.colors.textPrimary },
  switchHint: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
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
