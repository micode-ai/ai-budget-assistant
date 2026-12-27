/**
 * Pure helpers for the vehicle screens (ABA-796): reading what the user typed
 * into the fill-up form, and the numbers each card shows.
 */

/** "42,5" or "42.5" → 42.5; anything that is not a positive number → null. */
export function parseLiters(text: string): number | null {
  const v = Number(text.trim().replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.round(v * 1000) / 1000; // the API accepts three decimals
}

/** "123 456" → 123456; a fractional or negative reading → null. */
export function parseOdometer(text: string): number | null {
  const cleaned = text.trim().replace(/[\s  .,']/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const v = Number(cleaned);
  return Number.isSafeInteger(v) ? v : null;
}

export type FuelForm =
  | { state: 'cost' }
  | { state: 'fillUp'; liters: number; odometerKm: number | null }
  | { state: 'needsAmount' | 'badOdometer' };

/**
 * What the fuel form would save: both fields empty is a plain fuel cost (ABA-804), an amount is
 * a fill-up with or without the odometer (ABA-1055). Anything else names what to fix, so the
 * save button is never disabled without a reason on screen.
 */
export function readFuelForm(litersText: string, odometerText: string): FuelForm {
  const noOdometer = !odometerText.trim();
  if (!litersText.trim() && noOdometer) return { state: 'cost' };
  const odometerKm = parseOdometer(odometerText);
  if (!noOdometer && odometerKm === null) return { state: 'badOdometer' };
  const liters = parseLiters(litersText);
  return liters === null ? { state: 'needsAmount' } : { state: 'fillUp', liters, odometerKm };
}

/** "6.4" in the user's locale, or null when the stat is not known yet. */
export function formatConsumption(lPer100Km: number | null, locale: string): string | null {
  if (lPer100Km === null) return null;
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(lPer100Km);
}

export function formatKm(km: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(km);
}

/**
 * Whether the stats can say anything yet. The full-tank method needs a first
 * full fill as the baseline and a second one to close an interval, so until
 * then the card explains what is missing instead of showing dashes.
 */
export function hasConsumption(stats: { consumptionLPer100Km: number | null } | null): boolean {
  return !!stats && stats.consumptionLPer100Km !== null;
}

/** kWh for an electric car, litres for everything else. */
export function fuelUnitKey(fuelType: string): 'vehicles.unitKwh' | 'vehicles.unitLiters' {
  return fuelType === 'electric' ? 'vehicles.unitKwh' : 'vehicles.unitLiters';
}

/** `YYYY-MM-DD` (or a full ISO stamp) as the local calendar day it names — never `new Date(string)`, which reads UTC. */
export function parseDay(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** The sale price field: null when empty, undefined when it is not an amount. */
export function parseSalePrice(text: string): number | null | undefined {
  const v = text.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (v === '') return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(v)) return undefined;
  return Number(v);
}
