import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Expense, FuelLog, VehicleCostKind, VehicleCostLink } from '@budget/shared-types';
import { api } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { reloadVehicles, useVehicles } from '@/features/vehicles/useVehicles';
import {
  expenseDayKey,
  linkedInsurance,
  proposedRenewal,
  renewalFieldForCost,
  todayKey,
} from '@/features/vehicles/vehicleRenewals';
import { parseDay, readFuelForm } from '@/features/vehicles/vehicleDisplay';
import { getIntlLocale } from '@/i18n';
import { errorStatus, useExpenseLink, type LinkSaveResult, type NewExpenseTarget } from './useExpenseLink';

/** `fuel` is a fill-up (litres, odometer); the rest are other car costs (ABA-803). */
export type CarCostKind = 'fuel' | VehicleCostKind;
export const CAR_COST_KINDS: CarCostKind[] = ['fuel', 'service', 'insurance', 'parking', 'tax', 'other'];

interface CarLink {
  fuelLog: FuelLog | null;
  cost: VehicleCostLink | null;
}

const fetchLink = async (id: string): Promise<CarLink | null> => {
  const r = await api.getExpenseFuelLog(id);
  return r.fuelLog || r.cost ? { fuelLog: r.fuelLog, cost: r.cost ?? null } : null;
};

export interface VehicleCostValues {
  vehicleId: string;
  kind: CarCostKind;
  liters: string;
  odometer: string;
  fullTank: boolean;
}

/**
 * The car an expense is for, as an unsaved draft: a plain cost or a fill-up (ABA-796, ABA-803).
 * Shared by the Car section's sheet and the edit form's "Concerns" block. Nothing is written until
 * `save()`, and only when the user touched the draft. Without an `expense` (the create form) it starts
 * from `seed` (a resumed draft) and `save()` takes the row that was just created.
 */
export function useVehicleCostDraft(expense?: Expense, seed?: VehicleCostValues | null) {
  const { t } = useTranslation();
  const { allVehicles, accountId, loadFailed, reload: reloadVehicleList } = useVehicles();
  const expenseId = expense ? (expense.serverId ?? expense.id) : null;
  const { link, setLink, status, reload: reloadLink } = useExpenseLink(expenseId, fetchLink, 'Fuel log');
  const fuelLog = link?.fuelLog ?? null;
  const cost = link?.cost ?? null;

  const [vehicleId, setVehicleId] = useState<string | null>(seed?.vehicleId ?? null);
  const [kind, setKind] = useState<CarCostKind>(seed?.kind ?? 'fuel');
  const [liters, setLiters] = useState(seed?.liters ?? '');
  const [odometer, setOdometer] = useState(seed?.odometer ?? '');
  const [fullTank, setFullTank] = useState(seed?.fullTank ?? true);
  const touched = useRef(!!seed);

  const reset = useCallback(() => {
    const log = link?.fuelLog;
    touched.current = false;
    setVehicleId(log?.vehicleId ?? link?.cost?.vehicleId ?? null);
    setKind(link?.cost?.kind ?? 'fuel');
    setLiters(log ? String(Number(log.liters)) : '');
    setOdometer(log?.odometerKm != null ? String(log.odometerKm) : '');
    setFullTank(log?.isFullTank ?? true);
  }, [link]);

  useEffect(() => {
    if (!touched.current) reset();
  }, [reset]);

  const linkedVehicleId = fuelLog?.vehicleId ?? cost?.vehicleId;
  // An archived vehicle is offered only on the expense that already belongs to it.
  const vehicles = allVehicles.filter((v) => !v.archivedAt || v.id === linkedVehicleId);

  const touch = <A,>(set: (v: A) => void) => (v: A) => {
    touched.current = true;
    set(v);
  };

  const fuelForm = readFuelForm(liters, odometer);
  const invalidMessage =
    vehicleId && kind === 'fuel' && (fuelForm.state === 'needsAmount' || fuelForm.state === 'badOdometer')
      ? t(fuelForm.state === 'badOdometer' ? 'vehicles.odometerInvalid' : 'vehicles.fuelNeedsAmount')
      : null;

  /**
   * An insurance or service cost was just logged (ABA-829): offer to move the
   * vehicle's next date a year on. Only an offer — the user confirms, and a
   * date already a year out (rolled before) is left alone.
   */
  const rollForwardOffer = (
    forVehicleId: string,
    costKind: VehicleCostKind,
    date?: Expense['date'],
  ): (() => void) | undefined => {
    const field = renewalFieldForCost(costKind);
    const target = vehicles.find((v) => v.id === forVehicleId);
    const expenseDay = date && expenseDayKey(date);
    if (!field || !target || target.archivedAt || !expenseDay) return undefined;
    // A linked policy owns the insurance date; the vehicle's own one is not shown.
    if (costKind === 'insurance' && linkedInsurance(target)) return undefined;
    const next = proposedRenewal(target[field], expenseDay, todayKey());
    if (!next) return undefined;
    const nextDate = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(
      parseDay(next),
    );
    return () =>
      showAlert(t('vehicles.rollForwardTitle'), t(`vehicles.rollForward_${costKind}`, { vehicle: target.name, date: nextDate }), [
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

  const failure = (e: unknown): LinkSaveResult => {
    console.warn('[fuel] save failed:', e instanceof Error ? e.message : String(e));
    return { ok: false, message: errorStatus(e) === 404 ? t('vehicles.notSyncedYet') : t('vehicles.saveFailed') };
  };

  const remove = async (): Promise<LinkSaveResult> => {
    if (!expenseId) return { ok: true };
    try {
      if (fuelLog) await api.removeFuelLog(expenseId);
      else if (cost) await api.removeVehicleCost(expenseId);
      touched.current = false;
      setLink(null);
      return { ok: true };
    } catch (e) {
      return failure(e);
    }
  };

  const save = async (target?: NewExpenseTarget): Promise<LinkSaveResult> => {
    if (!touched.current) return { ok: true };
    if (!vehicleId) return remove();
    const id = target ? target.serverId : expenseId;
    if (!id) return { ok: false, message: t('vehicles.notSyncedYet') };
    if (invalidMessage) return { ok: false, message: invalidMessage };
    try {
      if (kind === 'fuel' && fuelForm.state === 'fillUp') {
        const saved = await api.upsertFuelLog(vehicleId, id, {
          liters: fuelForm.liters,
          odometerKm: fuelForm.odometerKm,
          isFullTank: fullTank,
        });
        touched.current = false;
        setLink({ fuelLog: saved, cost: null });
        return { ok: true };
      }
      const isNewLink = cost?.vehicleId !== vehicleId || cost?.kind !== kind;
      await api.setVehicleCost(vehicleId, id, kind);
      touched.current = false;
      setLink({ fuelLog: null, cost: { vehicleId, kind, source: null } });
      return { ok: true, after: isNewLink ? rollForwardOffer(vehicleId, kind, target?.date ?? expense?.date) : undefined };
    } catch (e) {
      return failure(e);
    }
  };

  return {
    fuelLog,
    cost,
    linkedVehicleId,
    vehicles,
    vehicleId,
    kind,
    liters,
    odometer,
    fullTank,
    invalidMessage,
    pick: touch(setVehicleId),
    pickKind: touch(setKind),
    setLiters: touch(setLiters),
    setOdometer: touch(setOdometer),
    setFullTank: touch(setFullTank),
    reset,
    status,
    loadFailed: loadFailed || status === 'failed',
    reload: () => {
      if (loadFailed) void reloadVehicleList();
      if (status === 'failed') reloadLink();
    },
    isDirty: () => touched.current,
    /** What is chosen, or null: the create form's stored draft, and whether there is a link to save. */
    values: vehicleId ? { vehicleId, kind, liters, odometer, fullTank } : null,
    save,
    remove,
  };
}

export type VehicleCostDraft = ReturnType<typeof useVehicleCostDraft>;
