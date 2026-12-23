import type { TFunction } from 'i18next';
import { formatCurrency } from '@budget/shared-utils';
import { fromDateInputValue } from '@/utils/dateInput';
import { getIntlLocale } from '@/i18n';

export const loanMoney = (amount: number, currencyCode: string) => formatCurrency(amount, currencyCode as any);

export const loanRate = (rate: number) => rate.toLocaleString(getIntlLocale(), { maximumFractionDigits: 3 });

export function loanDate(value: string): string {
  const date = fromDateInputValue(value, new Date(2000, 0, 1, 12));
  return date ? date.toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : value;
}

/** "6 y 3 mo" */
export function loanDuration(months: number, t: TFunction): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years > 0 ? t('loans.years', { count: years }) : null,
    rest > 0 || years === 0 ? t('loans.months', { count: rest }) : null,
  ]
    .filter(Boolean)
    .join(' ');
}
