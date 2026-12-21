import { formatCurrency } from '@budget/shared-utils';

/** One receipt line as the share text needs it. */
export interface ShareLine {
  description: string;
  quantity: number;
  totalPrice: number;
}

/** What may leave the device. Account name, wallet balance, tags and location are deliberately not fields here. */
export interface TransactionShareInput {
  merchant?: string | null;
  description?: string | null;
  amount: number;
  currencyCode: string;
  date: Date | string;
  categoryName?: string | null;
  notes?: string | null;
  items?: ShareLine[];
}

export interface TransactionShareOptions {
  hideCategory: boolean;
  hideNote: boolean;
  includeItems: boolean;
}

export interface TransactionShareLabels {
  category: string;
  note: string;
  items: string;
  footer: string;
}

export const DEFAULT_SHARE_OPTIONS: TransactionShareOptions = {
  hideCategory: true,
  hideNote: true,
  includeItems: true,
};

const MAX_LINES = 15;

function clean(s?: string | null): string {
  return (s ?? '').trim();
}

/** Plain-text summary of one transaction; pure, so it is the same on native and web. */
export function buildTransactionShareText(
  tx: TransactionShareInput,
  opts: TransactionShareOptions,
  labels: TransactionShareLabels,
  locale = 'en-US',
): string {
  const title = clean(tx.merchant) || clean(tx.description) || '';
  const d = typeof tx.date === 'string' ? new Date(tx.date) : tx.date;
  const dateStr = Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  const amountStr = formatCurrency(tx.amount, tx.currencyCode as Parameters<typeof formatCurrency>[1]);

  const out: string[] = [];
  if (title) out.push(title);
  out.push([dateStr, amountStr].filter(Boolean).join(' · '));

  const cat = clean(tx.categoryName);
  if (!opts.hideCategory && cat) out.push(`${labels.category}: ${cat}`);
  const note = clean(tx.notes);
  if (!opts.hideNote && note) out.push(`${labels.note}: ${note}`);

  const items = opts.includeItems ? (tx.items ?? []).filter((i) => clean(i.description)) : [];
  if (items.length > 0) {
    out.push('', `${labels.items}:`);
    for (const i of items.slice(0, MAX_LINES)) {
      const qty = i.quantity && i.quantity !== 1 ? ` ×${i.quantity}` : '';
      out.push(`• ${clean(i.description)}${qty} — ${formatCurrency(i.totalPrice, tx.currencyCode as Parameters<typeof formatCurrency>[1])}`);
    }
    if (items.length > MAX_LINES) out.push(`… +${items.length - MAX_LINES}`);
  }
  if (labels.footer) out.push('', labels.footer);
  return out.join('\n');
}
