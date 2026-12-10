import * as Papa from 'papaparse';
import type { BankParser, ParserOptions, ParserResult } from './parser.interface';
import { clean, detectCells, notNull } from './german-common';
import { parsePolishAmount } from '../utils/polish-amount';
import { parsePolishDate } from '../utils/polish-date';
import { paymentFieldsFor } from '../utils/payment-fields';
import { sniffDelimiter } from '../utils/delimiter';

/**
 * PrivatBank (Ukraine) — the card statement Privat24 exports ("Виписка").
 *
 * Written against real exports published by open-source importers, since no
 * user file was available:
 *
 * - Current Privat24 export is an XLSX workbook, sheet `Виписки`. Row 1 is a
 *   title merged across the table (`Виписка з Ваших карток за період
 *   27.07.2024 - 27.07.2025`; a 2026 export titles it `Історія операцій за
 *   період …`), row 2 the header, then one row per operation:
 *   `Дата;Категорія;Картка;Опис операції;Сума в валюті картки;Валюта картки;
 *   Сума в валюті транзакції;Валюта транзакції;Залишок на кінець періоду;
 *   Валюта залишку`. `Дата` is a TEXT cell holding date and time
 *   (`24.07.2025 04:49:39`); amounts are numeric cells. The XLSX reaches this
 *   parser as `;`-delimited text through `xlsxToCsv`, with the merged title
 *   repeated in every cell of line 0.
 * - The older XLS export had the same columns plus a separate `Час` column
 *   after `Дата`, and wrote currencies as words (`грн`, `дол`, `євро`). BIFF
 *   `.xls` cannot be read here, so it arrives only re-saved as CSV.
 * - Russian-language headers (`Сумма в валюте карты`, `Валюта карты`, …) are
 *   accepted as aliases of the Ukrainian ones.
 *
 * `Сума в валюті картки` is signed and is what left or reached the card, so it
 * drives kind and amount, in `Валюта картки`. `Сума в валюті транзакції` is
 * unsigned on a foreign purchase (`-805.88 UAH` vs `19.18 USD`) and is only
 * noted in the description when its currency differs. The export carries no
 * pending/hold marker, so every row with a date and an amount is imported.
 */

const COLUMNS = {
  date: ['дата'],
  time: ['час', 'время'],
  category: ['категорія', 'категория'],
  card: ['картка', 'карта'],
  description: ['опис операції', 'описание операции'],
  cardAmount: ['сума в валюті картки', 'сумма в валюте карты'],
  cardCurrency: ['валюта картки', 'валюта карты'],
  txAmount: ['сума в валюті транзакції', 'сумма в валюте транзакции'],
  txCurrency: ['валюта транзакції', 'валюта транзакции'],
} as const;

type Column = keyof typeof COLUMNS;

/**
 * Currency cell → ISO code. Keys are normalised by `currencyKey` (lower case,
 * no spaces, dots or apostrophes), so `дол.США`, `Євро`, `євро` and `ЄВРО`
 * all hit one entry. An ISO code passes through as itself.
 */
const CURRENCY_WORDS: Record<string, string> = {
  // UAH
  грн: 'UAH',
  гривня: 'UAH',
  гривні: 'UAH',
  гривень: 'UAH',
  гривна: 'UAH',
  гривны: 'UAH',
  '₴': 'UAH',
  // USD
  дол: 'USD',
  долар: 'USD',
  долари: 'USD',
  доларів: 'USD',
  долсша: 'USD',
  долл: 'USD',
  доллар: 'USD',
  доллары: 'USD',
  долларов: 'USD',
  доллсша: 'USD',
  $: 'USD',
  // EUR
  євро: 'EUR',
  евро: 'EUR',
  '€': 'EUR',
  // PLN
  злотий: 'PLN',
  злоті: 'PLN',
  злотих: 'PLN',
  злотый: 'PLN',
  злотые: 'PLN',
  злотых: 'PLN',
  zł: 'PLN',
  // GBP
  '£': 'GBP',
  фунт: 'GBP',
  // RUB
  руб: 'RUB',
};

const currencyKey = (s: string) => s.toLowerCase().replace(/[\s.'’ʼ`‘]/g, '');

/**
 * Privat24's own category → the standard English names the other parsers
 * suggest. Matched by word stem, Ukrainian and Russian. Anything else gets no
 * bank-derived hint: `suggestedCategoryName` creates a category the account
 * lacks, and the bank's taxonomy should not seed a user's category list.
 */
const BANK_CATEGORY_STEMS: Array<[RegExp, string]> = [
  // `продукт` alone is not enough: a "digital products" category exists.
  [/^продукт[иы],\s*супермаркет[иы]$|супермаркет/, 'Groceries'],
  [/аптек/, 'Health'],
  [/кафе|ресторан/, 'Cafe & Restaurants'],
  [/транспорт|таксі|такси/, 'Transport'],
];

/**
 * ISO code for a currency cell; '' for an empty cell; null for a value this
 * parser does not know, which the caller must not guess at.
 */
function privatCurrency(raw: string | undefined): string | null {
  const s = clean(raw);
  if (!s) return '';
  const mapped = CURRENCY_WORDS[currencyKey(s)];
  if (mapped) return mapped;
  const upper = s.toUpperCase();
  return /^[A-Z]{3}$/.test(upper) ? upper : null;
}

function bankCategoryHint(raw: string | undefined): string | undefined {
  const s = clean(raw).toLowerCase();
  if (!s) return undefined;
  return BANK_CATEGORY_STEMS.find(([re]) => re.test(s))?.[1];
}

export class PrivatBankParser implements BankParser {
  id = 'privatbank' as const;
  displayName = 'PrivatBank';

  detect(headers: string[], sampleRows: string[][] = []): boolean {
    // The header is line 2 (below the title), so it shows up among the sample
    // rows. monobank's column is `Сума в валюті картки (UAH)` and it has no
    // `Валюта картки` column, so exact cells keep it out.
    const cells = new Set(detectCells(headers, sampleRows));
    const has = (c: Column) => COLUMNS[c].some((name) => cells.has(name));
    return has('cardAmount') && has('cardCurrency') && has('description');
  }

  parse(text: string, _opts?: ParserOptions): ParserResult {
    const lines = text.split(/\r?\n/);
    const headerIdx = lines.findIndex((l) => {
      const low = l.toLowerCase();
      return COLUMNS.cardAmount.some((n) => low.includes(n)) && COLUMNS.cardCurrency.some((n) => low.includes(n));
    });
    const table = headerIdx >= 0 ? lines.slice(headerIdx).join('\n') : text;
    const result = Papa.parse<Record<string, string>>(table, {
      header: true,
      skipEmptyLines: true,
      delimiter: sniffDelimiter(table),
      transformHeader: (h) => h.trim(),
    });
    const headers = result.meta.fields ?? [];
    const key = (c: Column) => headers.find((h) => (COLUMNS[c] as readonly string[]).includes(h.toLowerCase()));
    const k = {
      date: key('date'),
      category: key('category'),
      card: key('card'),
      description: key('description'),
      cardAmount: key('cardAmount'),
      cardCurrency: key('cardCurrency'),
      txAmount: key('txAmount'),
      txCurrency: key('txCurrency'),
    };
    const cell = (r: Record<string, string>, h: string | undefined) => (h ? (r[h] ?? '') : '');

    const rows = result.data
      .map((r, idx) => {
        // Date cell holds `DD.MM.YYYY HH:MM:SS` (XLSX) or just the date (XLS,
        // whose time is a separate `Час` column the key does not need).
        const date = parsePolishDate(cell(r, k.date));
        const amount = parsePolishAmount(cell(r, k.cardAmount));
        if (!date || !Number.isFinite(amount) || amount === 0) return null;

        // An empty card-currency cell is a UAH card (the bank's home
        // currency). A value we cannot read is skipped, never booked as UAH:
        // it falls into the preview's not-imported count
        // (`countParseFailures`), which is how a parser reports a dropped row.
        const cardCurrency = privatCurrency(cell(r, k.cardCurrency));
        if (cardCurrency === null) return null;
        const currency = cardCurrency || 'UAH';
        const merchant = clean(cell(r, k.description));
        const txCurrency = privatCurrency(cell(r, k.txCurrency)) ?? '';
        const txAmount = Math.abs(parsePolishAmount(cell(r, k.txAmount)));
        // `description` is what the dedup key hashes, so it is built only from
        // the row's own cells, the same way on every import of the file.
        const description =
          txCurrency && txCurrency !== currency && Number.isFinite(txAmount) && txAmount > 0
            ? `${merchant} (${txAmount.toFixed(2)} ${txCurrency})`
            : merchant;

        const kind = (amount < 0 ? 'expense' : 'income') as 'expense' | 'income';
        return {
          idx,
          kind,
          date,
          amount: Math.abs(amount),
          currencyCode: currency,
          description,
          merchant: merchant || undefined,
          // The bank's category describes a purchase; on an incoming row it
          // would seed an income category named after a shop type.
          // Only Privat24's own category: the Polish brand dictionary's short
          // substrings (BP, HM…) misfire on Ukrainian descriptions.
          suggestedCategoryName: amount < 0 ? bankCategoryHint(cell(r, k.category)) : undefined,
          // The masked card number in `Картка`; an empty cell (a bank-side row) stays blank.
          ...paymentFieldsFor(kind, cell(r, k.card)),
        };
      })
      .filter(notNull);

    return { rows, detectedHeaders: headers };
  }
}
