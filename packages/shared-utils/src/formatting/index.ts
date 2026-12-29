import type { Currency } from '@budget/shared-types';
import { financialMonth } from './financial-month';
import { AMOUNT_MASK, isAmountMasked } from './amount-mask';

// Currency formatting
const currencyConfig: Record<Currency, { symbol: string; locale: string; position: 'before' | 'after' }> = {
  USD: { symbol: '$', locale: 'en-US', position: 'before' },
  EUR: { symbol: '€', locale: 'de-DE', position: 'after' },
  PLN: { symbol: 'zł', locale: 'pl-PL', position: 'after' },
  GBP: { symbol: '£', locale: 'en-GB', position: 'before' },
  UAH: { symbol: '₴', locale: 'uk-UA', position: 'after' },
  RUB: { symbol: '₽', locale: 'ru-RU', position: 'after' },
  BYN: { symbol: 'Br', locale: 'be-BY', position: 'after' },
  CZK: { symbol: 'Kč', locale: 'cs-CZ', position: 'after' },
  SEK: { symbol: 'kr', locale: 'sv-SE', position: 'after' },
  NOK: { symbol: 'kr', locale: 'nb-NO', position: 'after' },
  DKK: { symbol: 'kr', locale: 'da-DK', position: 'after' },
  HUF: { symbol: 'Ft', locale: 'hu-HU', position: 'after' },
  RON: { symbol: 'lei', locale: 'ro-RO', position: 'after' },
  CHF: { symbol: 'CHF', locale: 'de-CH', position: 'before' },
  BRL: { symbol: 'R$', locale: 'pt-BR', position: 'before' },
};

export * from './amount-mask';
export * from './amount-expression';
export * from './budget-period-limit';

export function formatCurrency(amount: number, currency: Currency | string): string {
  if (isAmountMasked()) return AMOUNT_MASK;
  const config = currencyConfig[currency as Currency];
  if (!config) {
    // Fallback for currencies not in currencyConfig (e.g., CHF, CAD, JPY)
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    return `${formatted} ${currency}`;
  }
  const formatted = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return config.position === 'before' ? `${config.symbol}${formatted}` : `${formatted} ${config.symbol}`;
}

export function formatCompactCurrency(amount: number, currency: Currency | string): string {
  if (isAmountMasked()) return AMOUNT_MASK;
  const config = currencyConfig[currency as Currency];
  const symbol = config?.symbol ?? currency;
  const before = config ? config.position === 'before' : false;

  if (amount >= 1000000) {
    const formatted = (amount / 1000000).toFixed(1);
    return before ? `${symbol}${formatted}M` : `${formatted}M ${symbol}`;
  }

  if (amount >= 1000) {
    const formatted = (amount / 1000).toFixed(1);
    return before ? `${symbol}${formatted}K` : `${formatted}K ${symbol}`;
  }

  return formatCurrency(amount, currency);
}

export function getCurrencySymbol(currency: Currency | string): string {
  return currencyConfig[currency as Currency]?.symbol ?? currency;
}

// Date formatting
export function formatDate(date: Date | string, options?: Intl.DateTimeFormatOptions, locale: string = 'en-US'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  // Intl throws "Invalid option" when dateStyle/timeStyle is combined with year/month/day,
  // so the defaults apply only when the caller did not pick a style (ABA-958 crash).
  if (options?.dateStyle || options?.timeStyle) {
    return d.toLocaleDateString(locale, options);
  }
  return d.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options,
  });
}

export function formatTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateTime(date: Date | string): string {
  return `${formatDate(date)} ${formatTime(date)}`;
}

export function formatRelativeDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} month${months > 1 ? 's' : ''} ago`;
  } else {
    const years = Math.floor(diffDays / 365);
    return `${years} year${years > 1 ? 's' : ''} ago`;
  }
}

// Date range helpers
export function getStartOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getEndOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function getStartOfMonth(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getEndOfMonth(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + 1, 0);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function getStartOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as first day
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getEndOfWeek(date: Date = new Date()): Date {
  const start = getStartOfWeek(date);
  const d = new Date(start);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

// Percentage formatting
export function formatPercentage(value: number, decimals: number = 0): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatPercentageChange(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

// Number formatting
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat('en-US', options).format(value);
}

export function formatCompactNumber(value: number): string {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`;
  }
  return value.toString();
}

// Compute the rolling [periodStart, periodEnd] window for a budget.
// Shared between the mobile store and (via budget-period.util.ts) the API so
// all three callers stay in sync on week boundaries and period edges.
export function computeBudgetPeriod(
  budget: { period: string; startDate: Date | string; endDate?: Date | string | null },
  now: Date = new Date(),
  anchorDay: number | null = null,
): { periodStart: Date; periodEnd: Date } {
  switch (budget.period) {
    case 'daily': {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return { periodStart: start, periodEnd: end };
    }
    case 'weekly':
      return { periodStart: getStartOfWeek(now), periodEnd: getEndOfWeek(now) };
    case 'yearly': {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      return { periodStart: start, periodEnd: end };
    }
    case 'custom':
      return {
        periodStart: new Date(budget.startDate),
        periodEnd: budget.endDate ? new Date(budget.endDate) : now,
      };
    case 'monthly':
    default: {
      const { start, end } = financialMonth(now, anchorDay);
      return { periodStart: start, periodEnd: end };
    }
  }
}

/**
 * Sanitizes a user-supplied string before embedding it in an AI prompt.
 * Prevents prompt injection by removing newlines (the primary injection vector)
 * and neutralizing well-known instruction-override trigger words.
 *
 * NOT for HTML/SQL sanitization — specifically for LLM prompt context.
 */
export function sanitizeForPrompt(text: string, maxLength = 200): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .slice(0, maxLength)
    .replace(/[\r\n\t]+/g, ' ')
    // eslint-disable-next-line no-control-regex -- intentional: strip control chars to defang prompt injection
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(
      /\b(ignore|disregard|forget|override|system|assistant|instruction|jailbreak)\b/gi,
      (match) => match[0] + '\u200B' + match.slice(1),
    )
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Financial month utilities
export {
  normalizeAnchorDay,
  financialMonth,
  shiftFinancialMonth,
  formatFinancialMonth,
} from './financial-month';

// Receipt category split arithmetic
export {
  buildCategorySplits,
  rescaleSplits,
  receiptTotalsReconcile,
  RECEIPT_SPLIT_DEFAULTS,
  type ExistingSplitShare,
  type ReceiptCategorySplit,
  type ReceiptSplitConfig,
  type RescaledSplit,
  type SplitInputItem,
} from './receipt-category-split';

// Which currencies the wallet should show for an account
export {
  resolveWalletCurrencies,
  type WalletCurrencyRow,
  type ResolvedWalletCurrency,
} from './wallet-currencies';

// Product-name normalization key (mirrors the API's product-category-rule
// cache key) — used client-side to match a shopping-list item against a
// scanned receipt's line items.
export { normalizeProductName } from './product-name';

// Category attribution — which categories an expense's money belongs to
export {
  attributeToCategories,
  attributableAmountForCategories,
  type AttributableExpense,
  type AttributableSplit,
  type CategoryAttribution,
} from './category-attribution';

// Deposit category name recognition (mirror of the API util)
export { isDepositCategoryName } from './deposit-category';

// Category tree — two-level hierarchy roll-up (mirror of the API util)
export {
  expandAllocatedCategoryIds,
  rollUpAllocationSpend,
  sortCategoriesAsTree,
  type TreeCategory,
  type AllocationRollUp,
} from './category-tree';

// Keyed category catalog (mirror of the API util)
export {
  CATEGORY_CATALOG,
  catalogKeyForName,
  catalogName,
  catalogEntry,
  type CatalogEntry,
  type CatalogLocale,
} from './category-catalog';

// ---------------------------------------------------------------------------
// Safe-to-spend cashflow formula (single source of truth for API + mobile
// offline fallback — must stay pure / no I/O).
// ---------------------------------------------------------------------------

export interface SafeToSpendInputs {
  /** Σ wallet current balances, already converted to base currency */
  walletBalance: number;
  /** Expected income before horizon, 0 when not inferred */
  expectedIncome: number;
  /** Σ upcoming active subscriptions due ≤ horizon, converted */
  upcomingSubscriptions: number;
  /** Σ upcoming recurring expenses due ≤ horizon, converted */
  upcomingRecurring: number;
  /** Σ unpaid instalment and advance payments due ≤ horizon, converted */
  upcomingInstallments?: number;
  /** Σ on-track goal contributions due before horizon, converted */
  goalContributions: number;
  /** Safety buffer (default 0 for v1) */
  buffer: number;
  /** Days remaining until horizon (inclusive, min 1) */
  daysRemaining: number;
}

export interface SafeToSpendResult {
  projectedObligations: number;
  projectedAvailable: number;
  /** max(0, (projectedAvailable - buffer) / daysRemaining) */
  safeToSpendToday: number;
}

/**
 * Pure deterministic safe-to-spend formula.
 * All monetary inputs MUST already be converted to the same base currency.
 */
export function computeSafeToSpend(inputs: SafeToSpendInputs): SafeToSpendResult {
  const {
    walletBalance,
    expectedIncome,
    upcomingSubscriptions,
    upcomingRecurring,
    upcomingInstallments = 0,
    goalContributions,
    buffer,
    daysRemaining,
  } = inputs;

  const projectedObligations =
    Math.max(0, upcomingSubscriptions) +
    Math.max(0, upcomingRecurring) +
    Math.max(0, upcomingInstallments) +
    Math.max(0, goalContributions);

  const projectedAvailable =
    walletBalance +
    Math.max(0, expectedIncome) -
    projectedObligations;

  const safeDays = Math.max(1, daysRemaining);
  const safeToSpendToday = Math.max(0, (projectedAvailable - buffer) / safeDays);

  return {
    projectedObligations: Math.round(projectedObligations * 100) / 100,
    projectedAvailable: Math.round(projectedAvailable * 100) / 100,
    safeToSpendToday: Math.round(safeToSpendToday * 100) / 100,
  };
}
export * from './budget-projection';

// Child cost attribution (mirror of the API util)
export {
  resolveAttributionMode,
  childAmounts,
  childCostSummary,
  benefitCoverage,
  isChildBenefitDescription,
  carryChildAttribution,
  normalizeProductKey,
  type AttributionMode,
  type AttribExpense,
  type AttribItem,
} from './child-attribution';

// App locale resolver and Intl mapper (twin of the API's common/utils/app-locale.ts)
export { resolveAppLocale, resolveAcceptLanguage, toIntlLocale } from './app-locale';
export * from './cash-flow-dates';
export * from './emergency-runway';
export * from './card-cycle';

// Country -> supported currency and the travel-currency nudge decision
export * from './country-currency';

// Payment method from free text (twin of the API's common/utils/payment-method-text.ts)
export { inferPaymentMethodFromText, normalizePaymentMethod, cardLabelFromText, paymentCardKey } from './payment-method-text';
export type { PaymentMethodGuess, InferredPaymentMethod } from './payment-method-text';
