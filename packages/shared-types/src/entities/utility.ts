/** Utility bill readings (docs/contracts/utility-bill-readings.md). */
export type UtilityKind = 'electricity' | 'gas' | 'water' | 'heating';
export type UtilityUnit = 'kwh' | 'm3' | 'gj';

/** What a charge on a bill pays for. */
export type UtilityChargeGroup = 'energy' | 'delivery' | 'subscription' | 'tax' | 'other';
/** `fixed` = the same whatever the consumption, `usage` = billed per kWh, m³ or GJ. */
export type UtilityChargeBasis = 'fixed' | 'usage' | 'other';

/** One printed line of a bill, in the bill's currency. Null = not printed. */
export interface UtilityCharge {
  name: string;
  group: UtilityChargeGroup;
  basis: UtilityChargeBasis;
  quantity: number | null;
  /** Net price of one unit. */
  unitPrice: number | null;
  net: number | null;
  vatPercent: number | null;
  gross: number | null;
}

/** The rest of a read bill, stored with the reading for statistics and the AI chat. */
export interface UtilityBillDetails {
  provider: string | null;
  tariff: string | null;
  /** The offer or product, when it has a name of its own. */
  product: string | null;
  contractEnd: string | null;
  /** The meter was estimated, not read; null = not stated. */
  estimated: boolean | null;
  /** Consumption of the last 12 months as printed, in the reading's unit. */
  yearConsumption: number | null;
  currencyCode: string | null;
  totalAmount: number | null;
  dueDate: string | null;
  charges: UtilityCharge[];
  /** The charges add up to `totalAmount`; false = some line is missing or was misread. */
  chargesComplete: boolean;
}

export interface UtilityReading {
  id: string;
  accountId: string;
  expenseId: string;
  kind: UtilityKind;
  consumption: number;
  unit: UtilityUnit;
  propertyLabel: string | null;
  /** (Expense amount − fixedCost) / consumption, in the expense's own currency. */
  unitPrice: number;
  /** Settlement period of the bill, `YYYY-MM-DD` or an ISO date, inclusive. */
  periodStart: string | null;
  periodEnd: string | null;
  meterFrom: number | null;
  meterTo: number | null;
  /** Gross charges that do not depend on consumption; null = unknown. */
  fixedCost: number | null;
  bill: UtilityBillDetails | null;
  createdAt: string;
}

export interface UpsertUtilityReadingRequest {
  kind: UtilityKind;
  consumption: number;
  unit: UtilityUnit;
  propertyLabel?: string | null;
  /** Absent keeps the stored value, null clears it. Dates are `YYYY-MM-DD`, both or neither. */
  periodStart?: string | null;
  periodEnd?: string | null;
  meterFrom?: number | null;
  meterTo?: number | null;
  fixedCost?: number | null;
  bill?: UtilityBillDetails | null;
}

/** What a model read from a utility bill or a payment schedule. Never saved without the user. */
export interface UtilityDocumentReading {
  type: 'bill' | 'payment_plan' | 'other';
  kind: UtilityKind | null;
  periodStart: string | null;
  periodEnd: string | null;
  consumption: number | null;
  unit: UtilityUnit | null;
  meterFrom: number | null;
  meterTo: number | null;
  /** Gross charges that do not depend on consumption. */
  fixedCost: number | null;
  bill: UtilityBillDetails;
  /** The schedule of a payment plan, by date. */
  payments: { dueDate: string; amount: number }[];
}

export type ReadUtilityDocumentRequest =
  | { expenseId: string; documentId: string }
  | { expenseId: string; receipt: true }
  | { name: string; mimeType: string; dataBase64: string };

export interface UtilityMonthPoint {
  /** `YYYY-MM` */
  month: string;
  consumption: number;
  cost: number;
  /** Without the fixed charges when `excludesFixed`, otherwise the whole bill per unit. */
  unitPrice: number | null;
  excludesFixed: boolean;
}

export interface UtilityYearOverYear {
  month: string;
  previousMonth: string;
  unitPriceChangePct: number | null;
  consumptionChangePct: number | null;
}

export interface UtilityPriceNudge {
  month: string;
  unitPrice: number;
  baseline: number;
  risePct: number;
}

export interface UtilityKindStats {
  kind: UtilityKind;
  unit: UtilityUnit;
  months: UtilityMonthPoint[];
  yearOverYear: UtilityYearOverYear | null;
  priceNudge: UtilityPriceNudge | null;
}

export interface UtilitySummary {
  currencyCode: string;
  fxApproximate: boolean;
  kinds: UtilityKindStats[];
  properties: string[];
}
