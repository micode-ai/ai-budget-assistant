import * as fs from 'fs';
import * as path from 'path';
import { detectParser, getParserById } from './registry';
import { decodeCsvBuffer } from '../utils/encoding';
import { sniffDelimiter } from '../utils/delimiter';
import { peekHeaders, peekSampleRows } from '../utils/csv-preview';
import { isXlsxBuffer, xlsxToCsv } from '../utils/xlsx-to-csv';

/**
 * PrivatBank (Privat24) statements. No user file was available, so the
 * fixtures follow exports published by open-source importers, with made-up
 * transactions and masked card numbers:
 *
 * - `privatbank.xlsx` — the current XLSX export as in uabean's test workbook
 *   (OSadovy/uabean, tests/importers/privatbank_xlsx): sheet `Виписки`, a title
 *   `Виписка з Ваших карток за період …` merged across row 1, the header in
 *   row 2, `Дата` a text cell with date and time, amounts numeric.
 * - `privatbank-2026.xlsx` — the same table under an unmerged
 *   `Історія операцій за період …` title (lota-ll/kopiyka, privat_sample.xlsx).
 * - `privatbank-legacy.csv` — the older XLS layout (separate `Час` column,
 *   currencies as `грн`/`дол`/`євро`, per uabean's privatbank_xls.py), as Excel
 *   re-saves it to CSV on a Ukrainian Windows: Windows-1251, CRLF, decimal
 *   comma, NBSP thousands. BIFF `.xls` itself is not readable by the import.
 * - `privatbank-ru.csv` — Russian-language column names (the aliases kopiyka
 *   accepts). Constructed: no public Russian-language export was found, so it
 *   carries no title line.
 *
 * Every file goes through the bytes → text step `ImportBankService` uses, then
 * detection from the first line plus three sample rows.
 */
async function load(name: string): Promise<string> {
  const buf = fs.readFileSync(path.join(__dirname, '__fixtures__', name));
  return isXlsxBuffer(buf) ? xlsxToCsv(buf) : decodeCsvBuffer(buf, 'auto');
}

function detect(text: string) {
  const delimiter = sniffDelimiter(text);
  return detectParser(peekHeaders(text, delimiter), peekSampleRows(text, 3, delimiter));
}

const privat = getParserById('privatbank')!;

async function rowsOf(name: string) {
  const text = await load(name);
  expect(detect(text)?.id).toBe('privatbank');
  return privat.parse(text).rows;
}

describe('PrivatBank detection', () => {
  it.each(['privatbank.xlsx', 'privatbank-2026.xlsx', 'privatbank-legacy.csv', 'privatbank-ru.csv'])(
    '%s → privatbank',
    async (file) => {
      expect(detect(await load(file))?.id).toBe('privatbank');
    },
  );

  it.each(['mbank.csv', 'mbank-real.csv', 'pko.csv', 'revolut.csv', 'dkb.csv', 'sparkasse-camt.csv', 'n26.csv'])(
    'does not claim %s',
    async (file) => {
      const text = await load(file);
      const delimiter = sniffDelimiter(text);
      expect(privat.detect(peekHeaders(text, delimiter), peekSampleRows(text, 3, delimiter))).toBe(false);
    },
  );

  it('claims no existing fixture of another bank or app', async () => {
    const dir = path.join(__dirname, '__fixtures__');
    const others = fs.readdirSync(dir).filter((f) => !f.startsWith('privatbank'));
    expect(others.length).toBeGreaterThan(20);
    for (const file of others) {
      const text = await load(file);
      const delimiter = sniffDelimiter(text);
      const claimed = privat.detect(peekHeaders(text, delimiter), peekSampleRows(text, 3, delimiter));
      expect({ file, claimed }).toEqual({ file, claimed: false });
    }
  });

  it('does not claim a monobank statement, whose card-amount column carries the currency', () => {
    const header = [
      'Дата i час операції', 'Деталі операції', 'MCC', 'Сума в валюті картки (UAH)', 'Сума в валюті операції',
      'Валюта', 'Курс', 'Сума комісій (UAH)', 'Сума кешбеку (UAH)', 'Залишок після операції',
    ];
    expect(privat.detect(header, [])).toBe(false);
  });
});

describe('PrivatBankParser', () => {
  it('reads the XLSX export: sign, card-currency amount, date out of date+time, merchant', async () => {
    const rows = await rowsOf('privatbank.xlsx');
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({
      kind: 'expense',
      date: '2026-10-30',
      amount: 412.6,
      currencyCode: 'UAH',
      merchant: 'Example Hosting',
      description: 'Example Hosting (9.99 USD)',
    });
    expect(rows[1]).toMatchObject({
      kind: 'expense',
      amount: 1234.5,
      merchant: 'Сільпо',
      description: 'Сільпо',
      suggestedCategoryName: 'Groceries',
    });
    expect(rows[2]).toMatchObject({ kind: 'income', amount: 2500, date: '2026-10-28', suggestedCategoryName: undefined });
    expect(rows[3]).toMatchObject({ kind: 'expense', amount: 89.9, suggestedCategoryName: 'Health' });
    // A bank-side row with an empty `Картка` (credit interest) is still money that left the account.
    expect(rows[4]).toMatchObject({ kind: 'expense', amount: 5, merchant: 'Списання відсотків за використання кредиту' });
  });

  it('reads the 2026 export with an unmerged title', async () => {
    const rows = await rowsOf('privatbank-2026.xlsx');
    expect(rows).toEqual([
      expect.objectContaining({ kind: 'expense', date: '2026-11-15', amount: 215, currencyCode: 'UAH', description: 'Uber Trip (4.50 EUR)', suggestedCategoryName: 'Transport' }),
      expect.objectContaining({ kind: 'expense', date: '2026-11-14', amount: 1000, description: 'Переказ на картку' }),
    ]);
  });

  it('reads the legacy layout re-saved as Windows-1251 CSV: word currencies, decimal comma, NBSP thousands', async () => {
    const rows = await rowsOf('privatbank-legacy.csv');
    expect(rows).toEqual([
      expect.objectContaining({ kind: 'expense', date: '2026-09-20', amount: 345, currencyCode: 'UAH', merchant: 'Пузата Хата', suggestedCategoryName: 'Cafe & Restaurants' }),
      expect.objectContaining({ kind: 'income', date: '2026-09-18', amount: 25000, currencyCode: 'UAH', merchant: 'Зарахування зарплати' }),
      expect.objectContaining({ kind: 'expense', date: '2026-09-17', amount: 12.4, currencyCode: 'USD', description: 'AMAZON MKTPL (11.80 EUR)' }),
    ]);
  });

  it('reads Russian-language column names', async () => {
    const rows = await rowsOf('privatbank-ru.csv');
    expect(rows).toEqual([
      expect.objectContaining({ kind: 'expense', date: '2026-08-12', amount: 410.25, currencyCode: 'UAH', merchant: 'АТБ-Маркет', suggestedCategoryName: 'Groceries' }),
      expect.objectContaining({ kind: 'income', date: '2026-08-11', amount: 1500, merchant: 'Пополнение карты' }),
    ]);
  });

  describe('currency cells', () => {
    const HEAD =
      'Дата;Категорія;Картка;Опис операції;Сума в валюті картки;Валюта картки;Сума в валюті транзакції;Валюта транзакції';
    const parseOne = (cardCurrency: string, txCurrency = cardCurrency) =>
      privat.parse(`${HEAD}\n01.12.2026 10:00:00;Інше;5168 **** **** 0001;Shop;-10,00;${cardCurrency};8,00;${txCurrency}`).rows;

    it.each([
      ['₴', 'UAH'],
      ['$', 'USD'],
      ['€', 'EUR'],
      ['zł', 'PLN'],
      ['£', 'GBP'],
    ])('reads the symbol %s as %s', (symbol, iso) => {
      expect(parseOne(symbol)).toEqual([expect.objectContaining({ currencyCode: iso, amount: 10 })]);
    });

    it.each([
      ['гривня', 'UAH'],
      ['гривні', 'UAH'],
      ['грн.', 'UAH'],
      ['долар', 'USD'],
      ['дол.США', 'USD'],
      ['доллар', 'USD'],
      ['ЄВРО', 'EUR'],
      ['Евро', 'EUR'],
      ['злотий', 'PLN'],
      ['злоті', 'PLN'],
    ])('reads the word form %s as %s', (word, iso) => {
      expect(parseOne(word)).toEqual([expect.objectContaining({ currencyCode: iso })]);
    });

    it('treats an empty card-currency cell as UAH', () => {
      expect(parseOne('', '')).toEqual([expect.objectContaining({ currencyCode: 'UAH', description: 'Shop' })]);
    });

    it('skips a row whose card currency it cannot read, rather than booking it as UAH', () => {
      expect(parseOne('тугрик')).toEqual([]);
    });

    it('notes a foreign transaction currency given as a word', () => {
      expect(parseOne('грн', 'долар')).toEqual([expect.objectContaining({ currencyCode: 'UAH', description: 'Shop (8.00 USD)' })]);
    });
  });

  describe('category hints', () => {
    const HEAD = 'Дата;Категорія;Картка;Опис операції;Сума в валюті картки;Валюта картки';
    const hint = (category: string, description = 'Shop') =>
      privat.parse(`${HEAD}\n01.12.2026 10:00:00;${category};5168 **** **** 0001;${description};-10,00;UAH`).rows[0]
        ?.suggestedCategoryName;

    it('maps the known groceries label, Ukrainian and Russian', () => {
      expect(hint('"Продукти, супермаркети"')).toBe('Groceries');
      expect(hint('"Продукты, супермаркеты"')).toBe('Groceries');
    });

    it('does not read a digital-products category as groceries', () => {
      expect(hint('Цифрові продукти')).toBeUndefined();
    });

    it('suggests nothing from the description alone (no Polish brand dictionary)', () => {
      expect(hint('Інше', 'BP AZS 123')).toBeUndefined();
      expect(hint('Інше', 'Biedronka')).toBeUndefined();
    });
  });

  it('builds the same rows on every parse of the same file, so the dedup keys repeat', async () => {
    const text = await load('privatbank.xlsx');
    expect(privat.parse(text).rows).toEqual(privat.parse(text).rows);
  });
});
