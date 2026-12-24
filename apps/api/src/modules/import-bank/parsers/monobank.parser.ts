import * as Papa from 'papaparse';
import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
import { clean, notNull } from './german-common';
import { parsePolishAmount } from '../utils/polish-amount';
import { parsePolishDate } from '../utils/polish-date';
import { sniffDelimiter } from '../utils/delimiter';

/**
 * monobank (Ukraine) — the CSV card statement. Contract:
 * docs/contracts/monobank-statement-import.md.
 *
 * Written from the layout public open-source projects use, since no user file
 * was available:
 *   "Дата i час операції","Деталі операції",MCC,"Сума в валюті картки (UAH)",
 *   "Сума в валюті операції",Валюта,Курс,"Сума комісій (UAH)",
 *   "Сума кешбеку (UAH)","Залишок після операції"
 * The `i` in the first name is often the Latin letter. The English names are
 * the least certain part.
 *
 * The card currency is part of the amount column's name. Commission is already
 * inside the card amount, and cashback is paid to a separate balance, so
 * neither column is read and neither makes a transaction of its own.
 */

const COLUMNS = {
  date: ['дата і час операції', 'дата і час', 'date and time'],
  description: ['деталі операції', 'description'],
  mcc: ['mcc'],
  cardAmount: ['сума в валюті картки', 'card currency amount'],
  txAmount: ['сума в валюті операції', 'operation amount'],
  txCurrency: ['валюта', 'валюта операції', 'currency', 'operation currency'],
} as const;

type Column = keyof typeof COLUMNS;

/** `Card currency amount, (UAH)` → `card currency amount`. */
function columnName(header: string): string {
  let s = (header ?? '')
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/, '')
    .replace(/,\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  // A Ukrainian header typed with the Latin `i`.
  if (/[а-яіїєґ]/.test(s)) s = s.replace(/i/g, 'і');
  return s;
}

function findColumn(headers: string[], column: Column): string | undefined {
  return headers.find((h) => (COLUMNS[column] as readonly string[]).includes(columnName(h)));
}

/** The ISO code at the end of the card amount's header. */
function headerCurrency(header: string | undefined): string | undefined {
  return header?.match(/\(\s*([A-Z]{3})\s*\)\s*$/)?.[1];
}

/** MCC → a category catalog name. A code not listed gets no hint. */
const MCC_CATEGORIES: Array<[string, number[]]> = [
  ['Groceries', [5411, 5422, 5441, 5451, 5462, 5499]],
  ['Alcohol', [5921]],
  ['Food & Dining', [5812, 5813, 5814]],
  ['Transport', [4111, 4121, 4131, 4784, 5541, 5542, 7523]],
  ['Health', [5912, 8011, 8021, 8043, 8062, 8071, 8099]],
  ['Bills & Utilities', [4814, 4900]],
  ['Subscriptions', [5968]],
  ['Entertainment', [7832, 7922, 7994, 7996, 7999]],
  ['Clothing', [5611, 5621, 5631, 5641, 5651, 5661, 5691, 5699]],
  ['Household', [5200, 5211, 5231, 5251, 5712, 5719]],
  ['Shopping', [5311, 5399, 5732]],
  ['Personal Care', [5977, 7230]],
  ['Travel', [4511, 4722, 7011]],
  ['Education', [8211, 8220, 8299]],
  ['Gifts', [5992]],
];

function mccCategory(mcc: number): string | undefined {
  // 3000–3999 are individual airlines, car rentals and hotel chains.
  if (mcc >= 3000 && mcc <= 3999) return 'Travel';
  return MCC_CATEGORIES.find(([, codes]) => codes.includes(mcc))?.[0];
}

/** Money transfers, and cash taken at a counter or an ATM. */
const TRANSFER_MCC = 4829;
const CASH_MCC = new Set([6010, 6011]);

function mccPaymentMethod(mcc: number): 'card' | 'transfer' | undefined {
  if (!mcc || CASH_MCC.has(mcc)) return undefined;
  return mcc === TRANSFER_MCC ? 'transfer' : 'card';
}

/**
 * Money moved into or out of the user's own jar ("банка"). `з банку` is "from
 * the BANK", so only the forms that can mean a jar are listed.
 */
const JAR_RE =
  /^(на банку|з банки|із банки|из банки|с банки|(поповнення|зняття|часткове зняття|пополнение|снятие) (з )?банки|(to|from) (the )?jar)(?=$|[\s«"“'])/i;

export class MonobankParser implements BankParser {
  id = 'monobank' as const;
  displayName = 'monobank';

  detect(headers: string[], _sampleRows: string[][] = []): boolean {
    return (
      !!findColumn(headers, 'date') &&
      !!findColumn(headers, 'description') &&
      !!findColumn(headers, 'mcc') &&
      !!headerCurrency(findColumn(headers, 'cardAmount'))
    );
  }

  parse(text: string, _opts?: ParserOptions): ParserResult {
    const result = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      delimiter: sniffDelimiter(text),
      transformHeader: (h) => h.trim(),
    });
    const headers = result.meta.fields ?? [];
    const k = {
      date: findColumn(headers, 'date'),
      description: findColumn(headers, 'description'),
      mcc: findColumn(headers, 'mcc'),
      cardAmount: findColumn(headers, 'cardAmount'),
      txAmount: findColumn(headers, 'txAmount'),
      txCurrency: findColumn(headers, 'txCurrency'),
    };
    // No currency in the header means the amounts cannot be booked: never assume UAH.
    const currency = headerCurrency(k.cardAmount);
    if (!currency) return { rows: [], detectedHeaders: headers };

    const cell = (r: Record<string, string>, h: string | undefined) => (h ? (r[h] ?? '') : '');
    let ignoredRows = 0;

    const rows = result.data
      .map((r, idx) => {
        const date = parsePolishDate(cell(r, k.date));
        const amount = parsePolishAmount(cell(r, k.cardAmount));
        if (!date || !Number.isFinite(amount)) return null;
        // A card check moves no money.
        if (amount === 0) {
          ignoredRows += 1;
          return null;
        }

        const merchant = clean(cell(r, k.description));
        const txCurrency = clean(cell(r, k.txCurrency)).toUpperCase();
        const txAmount = Math.abs(parsePolishAmount(cell(r, k.txAmount)));
        // `description` is what the dedup key hashes: the row's own cells only.
        const description =
          /^[A-Z]{3}$/.test(txCurrency) && txCurrency !== currency && txAmount > 0
            ? `${merchant} (${txAmount.toFixed(2)} ${txCurrency})`
            : merchant;

        const kind = (amount < 0 ? 'expense' : 'income') as 'expense' | 'income';
        const mcc = Number(clean(cell(r, k.mcc))) || 0;
        const jar = JAR_RE.test(merchant);
        const category = kind === 'expense' && !jar ? mccCategory(mcc) : undefined;
        const paymentMethod = kind === 'expense' ? mccPaymentMethod(mcc) : undefined;

        return {
          idx,
          kind,
          date,
          amount: Math.abs(amount),
          currencyCode: currency,
          description,
          merchant: merchant || undefined,
          suggestedCategoryName: category,
          ...(paymentMethod ? { paymentMethod } : {}),
          ...(jar ? { skipReason: 'savings_movement' as const } : {}),
        };
      })
      .filter(notNull);

    return { rows, detectedHeaders: headers, ignoredRows };
  }
}
