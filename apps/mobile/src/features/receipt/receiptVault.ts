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
  /** The stored receipt is a PDF, which `<Image>` cannot draw. Absent from an older API. */
  isPdf?: boolean;
}

export interface ReceiptVaultMerchant {
  name: string;
  count: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The filter patch for picking a category (or clearing it with `null`). */
export function categoryFilter(category: { id: string; name: string } | null): Pick<ReceiptVaultFilters, 'categoryId' | 'categoryName'> {
  if (!category) return { categoryId: '', categoryName: '' };
  return UUID_RE.test(category.id)
    ? { categoryId: category.id, categoryName: category.name }
    : { categoryId: '', categoryName: category.name };
}

export interface ReceiptVaultPage {
  data: ReceiptVaultItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
}

/** A preset date range, or `custom` for the two picked days. */
export type VaultPeriod = 'all' | 'thisMonth' | 'lastMonth' | 'last3Months' | 'thisYear' | 'lastYear' | 'custom';

export const VAULT_PERIODS: VaultPeriod[] = ['all', 'thisMonth', 'lastMonth', 'last3Months', 'thisYear', 'lastYear', 'custom'];

/**
 * Text and amount fields are raw user input; `startDate`/`endDate` are `YYYY-MM-DD` and only
 * read when `period` is `custom`. `categoryId` is the device's id for the category; a seeded
 * `default-*` one is not a UUID, so it travels as `categoryName` instead.
 */
export interface ReceiptVaultFilters {
  search: string;
  period: VaultPeriod;
  startDate: string;
  endDate: string;
  merchant: string;
  categoryId: string;
  categoryName: string;
  minAmount: string;
  maxAmount: string;
}

export const EMPTY_VAULT_FILTERS: ReceiptVaultFilters = {
  search: '',
  period: 'all',
  startDate: '',
  endDate: '',
  merchant: '',
  categoryId: '',
  categoryName: '',
  minAmount: '',
  maxAmount: '',
};

/** A local calendar day as `YYYY-MM-DD` — never through `toISOString()`, which is UTC. */
function day(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The `YYYY-MM-DD` bounds a period stands for, on the device's calendar. */
export function periodRange(filters: ReceiptVaultFilters, now: Date = new Date()): { start?: string; end?: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (filters.period) {
    case 'thisMonth':
      return { start: day(new Date(y, m, 1)), end: day(now) };
    case 'lastMonth':
      return { start: day(new Date(y, m - 1, 1)), end: day(new Date(y, m, 0)) };
    case 'last3Months':
      return { start: day(new Date(y, m - 3, now.getDate())), end: day(now) };
    case 'thisYear':
      return { start: day(new Date(y, 0, 1)), end: day(now) };
    case 'lastYear':
      // The whole previous calendar year: what a tax return is filed for.
      return { start: day(new Date(y - 1, 0, 1)), end: day(new Date(y - 1, 11, 31)) };
    case 'custom':
      return {
        start: DATE_RE.test(filters.startDate) ? filters.startDate : undefined,
        end: DATE_RE.test(filters.endDate) ? filters.endDate : undefined,
      };
    default:
      return {};
  }
}

export const RECEIPT_VAULT_PAGE_SIZE = 30;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** `12,50` and `12.50` both parse; anything non-numeric or negative is dropped. */
export function parseAmountInput(raw: string): number | null {
  const n = Number(raw.trim().replace(',', '.'));
  return raw.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

export function buildVaultQuery(filters: ReceiptVaultFilters, page: number, now: Date = new Date()): string {
  const p = new URLSearchParams();
  p.append('page', String(page));
  p.append('limit', String(RECEIPT_VAULT_PAGE_SIZE));
  const search = filters.search.trim();
  if (search) p.append('search', search);
  const { start, end } = periodRange(filters, now);
  if (start) p.append('startDate', start);
  if (end) p.append('endDate', end);
  if (filters.merchant.trim()) p.append('merchant', filters.merchant.trim());
  if (filters.categoryId) p.append('categoryId', filters.categoryId);
  else if (filters.categoryName) p.append('categoryName', filters.categoryName);
  const min = parseAmountInput(filters.minAmount);
  const max = parseAmountInput(filters.maxAmount);
  if (min !== null) p.append('minAmount', String(min));
  if (max !== null) p.append('maxAmount', String(max));
  return p.toString();
}

export function hasActiveFilters(filters: ReceiptVaultFilters): boolean {
  return filters.period !== 'all' || buildVaultQuery(filters, 1) !== buildVaultQuery(EMPTY_VAULT_FILTERS, 1);
}

/** Appends a page, dropping ids already present (a receipt added mid-scroll shifts pages). */
export function mergeVaultPages(prev: ReceiptVaultItem[], next: ReceiptVaultItem[]): ReceiptVaultItem[] {
  const seen = new Set(prev.map((r) => r.id));
  return [...prev, ...next.filter((r) => !seen.has(r.id))];
}

export function receiptTitle(item: ReceiptVaultItem): string {
  return item.merchant?.trim() || item.description?.trim() || '';
}

/** What the vault shows: receipts on expenses, or the files attached to incomes. */
export type VaultMode = 'expenses' | 'income';

/** One file attached to an income; only the member who added the income gets it. */
export interface IncomeVaultItem {
  documentId: string;
  incomeId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  date: string;
  description: string | null;
  category: string | null;
  amount: number;
  currencyCode: string;
  encrypted: boolean;
}

export interface IncomeVaultPage {
  data: IncomeVaultItem[];
  pagination: ReceiptVaultPage['pagination'];
}

/** The filters that mean something for income files: merchant and category describe expenses. */
export function incomeVaultFilters(filters: ReceiptVaultFilters): ReceiptVaultFilters {
  return { ...filters, merchant: '', categoryId: '', categoryName: '' };
}

/** The receipts export query; `includeIncome` also packs the caller's income files. */
export function buildReceiptExportQuery(filters: ReceiptVaultFilters, includeIncome: boolean, now: Date = new Date()): string {
  const query = buildVaultQuery(filters, 1, now);
  return includeIncome ? `${query}&includeIncome=true` : query;
}

export function mergeIncomeVaultPages(prev: IncomeVaultItem[], next: IncomeVaultItem[]): IncomeVaultItem[] {
  const seen = new Set(prev.map((r) => r.documentId));
  return [...prev, ...next.filter((r) => !seen.has(r.documentId))];
}
