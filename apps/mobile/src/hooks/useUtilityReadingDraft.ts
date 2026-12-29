import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Expense, UtilityBillDetails, UtilityDocumentReading, UtilityKind, UtilityReading, UtilityUnit } from '@budget/shared-types';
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

/** Empty is "not known", which is fine; text or a negative number is a typo. */
function parseFixed(raw: string): number | null | undefined {
  if (!raw.trim()) return null;
  const n = Number(raw.trim().replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
}

const numberText = (n: number | null | undefined) => (n == null ? '' : String(Number(n)));

const fetchReading = (id: string): Promise<UtilityReading | null> => api.getUtilityReading(id).then((r) => r ?? null);

export interface UtilityReadingValues {
  kind: UtilityKind;
  unit: UtilityUnit;
  consumption: string;
  property: string;
  /** Bill details; absent in a draft stored by an older version. Days are `YYYY-MM-DD`, '' = not set. */
  details?: BillDetails;
  bill?: UtilityBillDetails | null;
}

export interface BillDetails {
  periodStart: string;
  periodEnd: string;
  meterFrom: string;
  meterTo: string;
  fixedCost: string;
}

const NO_DETAILS: BillDetails = { periodStart: '', periodEnd: '', meterFrom: '', meterTo: '', fixedCost: '' };

const detailsOf = (r: UtilityReading | null): BillDetails =>
  r
    ? {
        periodStart: r.periodStart?.slice(0, 10) ?? '',
        periodEnd: r.periodEnd?.slice(0, 10) ?? '',
        meterFrom: numberText(r.meterFrom),
        meterTo: numberText(r.meterTo),
        fixedCost: numberText(r.fixedCost),
      }
    : NO_DETAILS;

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
  const [details, setDetails] = useState<BillDetails>(seed?.details ?? NO_DETAILS);
  /** Everything else a document gave (the charges, the tariff): stored as read, not editable here. */
  const [bill, setBill] = useState<UtilityBillDetails | null>(seed?.bill ?? null);
  const touched = useRef(!!seed);

  const reset = useCallback(() => {
    const k = reading?.kind ?? 'electricity';
    touched.current = false;
    setIsOpen(!!reading);
    setKind(k);
    setUnit(reading?.unit ?? DEFAULT_UNIT[k]);
    setConsumption(reading ? String(Number(reading.consumption)) : '');
    setProperty(reading?.propertyLabel ?? '');
    setDetails(detailsOf(reading));
    setBill(reading?.bill ?? null);
  }, [reading]);

  useEffect(() => {
    if (!touched.current) reset();
  }, [reset]);

  const touch = <A,>(set: (v: A) => void) => (v: A) => {
    touched.current = true;
    set(v);
  };

  const patch = (part: Partial<BillDetails>) => {
    touched.current = true;
    setDetails((d) => ({ ...d, ...part }));
  };

  /** Fills the form from a document. A value the document does not show leaves the field as it was. */
  const applyDocument = (doc: UtilityDocumentReading, currencyCode: string) => {
    touched.current = true;
    const nextKind = doc.kind ?? kind;
    setKind(nextKind);
    if (doc.unit) setUnit(doc.unit);
    else if (nextKind !== kind) setUnit(DEFAULT_UNIT[nextKind]);
    if (doc.consumption !== null) setConsumption(String(doc.consumption));
    setBill(doc.bill);
    setDetails((d) => ({
      periodStart: doc.periodStart ?? d.periodStart,
      periodEnd: doc.periodEnd ?? d.periodEnd,
      // Readings and the fixed part belong to this one bill: never keep those of another.
      meterFrom: numberText(doc.meterFrom),
      meterTo: numberText(doc.meterTo),
      fixedCost: doc.bill.currencyCode && doc.bill.currencyCode !== currencyCode ? '' : numberText(doc.fixedCost),
    }));
  };

  const parsed = parseConsumption(consumption);
  const fixed = parseFixed(details.fixedCost);
  const halfPeriod = !details.periodStart !== !details.periodEnd;
  const periodInvalid = halfPeriod || details.periodStart > details.periodEnd;
  const problem =
    parsed === null
      ? t('utilities.reading.consumptionInvalid')
      : fixed === undefined
        ? t('utilities.reading.fixedInvalid')
        : periodInvalid
          ? t('utilities.reading.periodInvalid')
          : null;
  /** Opened and left untouched-empty on an expense with no reading: nothing to save, not an error. */
  const isBlank =
    !reading && !consumption.trim() && !property.trim() && Object.values(details).every((v) => !v.trim());

  const failure = (e: unknown): LinkSaveResult => {
    console.warn('[utility] save failed:', e instanceof Error ? e.message : String(e));
    return {
      ok: false,
      message:
        errorStatus(e) === 404
          ? t('utilities.reading.notSyncedYet')
          : e instanceof Error && e.message.includes('fixed_cost_too_large')
            ? t('utilities.reading.fixedTooLarge')
            : t('utilities.reading.saveFailed'),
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
    if (problem !== null || parsed === null) return { ok: false, message: problem ?? '' };
    const id = target ? target.serverId : expenseId;
    if (!id) return { ok: false, message: t('utilities.reading.notSyncedYet') };
    try {
      const saved = await api.upsertUtilityReading(id, {
        kind,
        consumption: parsed,
        unit,
        propertyLabel: property.trim() || null,
        periodStart: details.periodStart || null,
        periodEnd: details.periodEnd || null,
        meterFrom: details.meterFrom ? Number(details.meterFrom) : null,
        meterTo: details.meterTo ? Number(details.meterTo) : null,
        fixedCost: fixed ?? null,
        bill,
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
    ...details,
    bill,
    expenseId,
    canSave: problem === null,
    invalidMessage: isOpen && !isBlank ? problem : null,
    setOpen: touch(setIsOpen),
    pickKind: (k: UtilityKind) => {
      touched.current = true;
      setKind(k);
      setUnit(DEFAULT_UNIT[k]);
    },
    setUnit: touch(setUnit),
    setConsumption: touch(setConsumption),
    setProperty: touch(setProperty),
    setPeriod: (p: Partial<Pick<BillDetails, 'periodStart' | 'periodEnd'>>) => patch(p),
    setFixedCost: (v: string) => patch({ fixedCost: v }),
    applyDocument,
    reset,
    status,
    loadFailed: status === 'failed',
    reload,
    isDirty: () => touched.current,
    /** What is typed, or null: the create form's stored draft, and whether there is a link to save. */
    values: isOpen && !isBlank ? { kind, unit, consumption, property, details, bill } : null,
    save,
    remove,
  };
}

export type UtilityReadingDraft = ReturnType<typeof useUtilityReadingDraft>;
