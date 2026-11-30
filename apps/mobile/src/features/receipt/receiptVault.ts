/** Pure helpers for the receipt vault (browse and find saved receipts). */

export interface ReceiptVaultItem {
  id: string;
  clientId: string | null;
  merchant: string | null;
  description: string | null;
  amount: number;
  currencyCode: string;
  date: string;
  /** E2EE row: merchant/amount are not readable, only the date is. */
  encrypted: boolean;
}

export interface ReceiptVaultPage {
  data: ReceiptVaultItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
}

/** Text fields are raw user input; dates are `YYYY-MM-DD` strings. */
export interface ReceiptVaultFilters {
  search: string;
  startDate: string;
  endDate: string;
  minAmount: string;
  maxAmount: string;
}

export const EMPTY_VAULT_FILTERS: ReceiptVaultFilters = {
  search: '',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
};

export const RECEIPT_VAULT_PAGE_SIZE = 30;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `12,50` and `12.50` both parse; anything non-numeric or negative is dropped. */
export function parseAmountInput(raw: string): number | null {
  const n = Number(raw.trim().replace(',', '.'));
  return raw.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

export function buildVaultQuery(filters: ReceiptVaultFilters, page: number): string {
  const p = new URLSearchParams();
  p.append('page', String(page));
  p.append('limit', String(RECEIPT_VAULT_PAGE_SIZE));
  const search = filters.search.trim();
  if (search) p.append('search', search);
  if (DATE_RE.test(filters.startDate)) p.append('startDate', filters.startDate);
  if (DATE_RE.test(filters.endDate)) p.append('endDate', filters.endDate);
  const min = parseAmountInput(filters.minAmount);
  const max = parseAmountInput(filters.maxAmount);
  if (min !== null) p.append('minAmount', String(min));
  if (max !== null) p.append('maxAmount', String(max));
  return p.toString();
}

export function hasActiveFilters(filters: ReceiptVaultFilters): boolean {
  return buildVaultQuery(filters, 1) !== buildVaultQuery(EMPTY_VAULT_FILTERS, 1);
}

/** Appends a page, dropping ids already present (a receipt added mid-scroll shifts pages). */
export function mergeVaultPages(prev: ReceiptVaultItem[], next: ReceiptVaultItem[]): ReceiptVaultItem[] {
  const seen = new Set(prev.map((r) => r.id));
  return [...prev, ...next.filter((r) => !seen.has(r.id))];
}

export function receiptTitle(item: ReceiptVaultItem): string {
  return item.merchant?.trim() || item.description?.trim() || '';
}
