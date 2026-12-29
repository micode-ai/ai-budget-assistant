import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Expense, UtilityKind, UtilityReading, UtilityUnit } from '@budget/shared-types';
import { api } from '@/services/api';
import { errorStatus, useExpenseLink, type LinkSaveResult, type NewExpenseTarget } from './useExpenseLink';

export const UTILITY_KINDS: UtilityKind[] = ['electricity', 'gas', 'water', 'heating'];
export const UTILITY_UNITS: UtilityUnit[] = ['kwh', 'm3', 'gj'];
export const UTILITY_UNIT_LABEL: Record<UtilityUnit, string> = { kwh: 'kWh', m3: 'm³', gj: 'GJ' };
const DEFAULT_UNIT: Record<UtilityKind, UtilityUnit> = { electricity: 'kwh', gas: 'm3', water: 'm3', heating: 'gj' };

function parseConsumption(raw: string): number | null {
  const n = Number(raw.trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const fetchReading = (id: string): Promise<UtilityReading | null> => api.getUtilityReading(id).then((r) => r ?? null);

export interface UtilityReadingValues {
  kind: UtilityKind;
  unit: UtilityUnit;
  consumption: string;
  property: string;
}

/**
 * A utility bill's consumption as an unsaved draft (ABA-849). Shared by the reading section's sheet
 * and the edit form. `isOpen` is whether the expense carries (or is being given) a reading. The
 * server prices a unit from the STORED expense amount, so a caller that also changes the amount
 * must let that update land before calling `save()`. Without an `expense` (the create form) it starts
 * from `seed` (a resumed draft) and `save()` takes the row that was just created.
 */
export function useUtilityReadingDraft(expense?: Expense, seed?: UtilityReadingValues | null) {
  const { t } = useTranslation();
  const expenseId = expense ? (expense.serverId ?? expense.id) : null;
  const { link: reading, setLink, status, reload } = useExpenseLink(expenseId, fetchReading, 'Utility reading');

  const [isOpen, setIsOpen] = useState(!!seed);
  const [kind, setKind] = useState<UtilityKind>(seed?.kind ?? 'electricity');
  const [unit, setUnit] = useState<UtilityUnit>(seed?.unit ?? 'kwh');
  const [consumption, setConsumption] = useState(seed?.consumption ?? '');
  const [property, setProperty] = useState(seed?.property ?? '');
  const touched = useRef(!!seed);

  const reset = useCallback(() => {
    const k = reading?.kind ?? 'electricity';
    touched.current = false;
    setIsOpen(!!reading);
    setKind(k);
    setUnit(reading?.unit ?? DEFAULT_UNIT[k]);
    setConsumption(reading ? String(Number(reading.consumption)) : '');
    setProperty(reading?.propertyLabel ?? '');
  }, [reading]);

  useEffect(() => {
    if (!touched.current) reset();
  }, [reset]);

  const touch = <A,>(set: (v: A) => void) => (v: A) => {
    touched.current = true;
    set(v);
  };

  const parsed = parseConsumption(consumption);
  /** Opened and left untouched-empty on an expense with no reading: nothing to save, not an error. */
  const isBlank = !reading && !consumption.trim() && !property.trim();

  const failure = (e: unknown): LinkSaveResult => {
    console.warn('[utility] save failed:', e instanceof Error ? e.message : String(e));
    return {
      ok: false,
      message: errorStatus(e) === 404 ? t('utilities.reading.notSyncedYet') : t('utilities.reading.saveFailed'),
    };
  };

  const remove = async (): Promise<LinkSaveResult> => {
    try {
      if (reading && expenseId) await api.deleteUtilityReading(expenseId);
      touched.current = false;
      setLink(null);
      setIsOpen(false);
      return { ok: true };
    } catch (e) {
      return failure(e);
    }
  };

  const save = async (target?: NewExpenseTarget): Promise<LinkSaveResult> => {
    if (!touched.current) return { ok: true };
    if (!isOpen) return remove();
    if (isBlank) return { ok: true };
    if (parsed === null) return { ok: false, message: t('utilities.reading.consumptionInvalid') };
    const id = target ? target.serverId : expenseId;
    if (!id) return { ok: false, message: t('utilities.reading.notSyncedYet') };
    try {
      const saved = await api.upsertUtilityReading(id, {
        kind,
        consumption: parsed,
        unit,
        propertyLabel: property.trim() || null,
      });
      touched.current = false;
      setLink(saved);
      return { ok: true };
    } catch (e) {
      return failure(e);
    }
  };

  return {
    reading,
    isOpen,
    kind,
    unit,
    consumption,
    property,
    canSave: parsed !== null,
    invalidMessage: isOpen && !isBlank && parsed === null ? t('utilities.reading.consumptionInvalid') : null,
    setOpen: touch(setIsOpen),
    pickKind: (k: UtilityKind) => {
      touched.current = true;
      setKind(k);
      setUnit(DEFAULT_UNIT[k]);
    },
    setUnit: touch(setUnit),
    setConsumption: touch(setConsumption),
    setProperty: touch(setProperty),
    reset,
    status,
    loadFailed: status === 'failed',
    reload,
    isDirty: () => touched.current,
    /** What is typed, or null: the create form's stored draft, and whether there is a link to save. */
    values: isOpen && !isBlank ? { kind, unit, consumption, property } : null,
    save,
    remove,
  };
}

export type UtilityReadingDraft = ReturnType<typeof useUtilityReadingDraft>;
