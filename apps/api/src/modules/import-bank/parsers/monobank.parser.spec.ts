import * as fs from 'fs';
import * as path from 'path';
import { detectParser, getParserById } from './registry';
import { decodeCsvBuffer } from '../utils/encoding';
import { sniffDelimiter } from '../utils/delimiter';
import { peekHeaders, peekSampleRows, countParseFailures } from '../utils/csv-preview';

/**
 * monobank statements. No user file was available: the fixtures follow the
 * layout public open-source projects use, with made-up transactions.
 */
function load(name: string): string {
  return decodeCsvBuffer(fs.readFileSync(path.join(__dirname, '__fixtures__', name)), 'auto');
}

function detect(text: string) {
  const delimiter = sniffDelimiter(text);
  return detectParser(peekHeaders(text, delimiter), peekSampleRows(text, 3, delimiter))?.id;
}

const monobank = getParserById('monobank')!;

describe('MonobankParser', () => {
  const text = load('monobank.csv');
  const { rows, ignoredRows } = monobank.parse(text);
  const byMerchant = (name: string) => rows.find((r) => r.merchant === name)!;

  it('is auto-detected, in Ukrainian and in English', () => {
    expect(detect(text)).toBe('monobank');
    expect(detect(load('monobank-en.csv'))).toBe('monobank');
  });

  it('does not claim another bank that lacks the MCC column or the card currency', () => {
    expect(monobank.detect(['Дата', 'Опис операції', 'Сума в валюті картки', 'Валюта картки'], [])).toBe(false);
    expect(monobank.detect(['Date and time', 'Description', 'MCC', 'Amount'], [])).toBe(false);
  });

  it('books a purchase in the card currency with the MCC category and no extra rows', () => {
    expect(byMerchant('Сільпо')).toMatchObject({
      kind: 'expense',
      date: '2026-11-02',
      amount: 1245.5,
      currencyCode: 'UAH',
      description: 'Сільпо',
      suggestedCategoryName: 'Groceries',
      paymentMethod: 'card',
    });
    // Cashback 24.91 and commission on the transfer row add nothing.
    expect(rows).toHaveLength(8);
    expect(rows.some((r) => r.amount === 24.91 || r.amount === 7.5)).toBe(false);
  });

  it('keeps the original amount of a foreign purchase in the description', () => {
    expect(byMerchant('Netflix.com')).toMatchObject({
      amount: 449,
      currencyCode: 'UAH',
      description: 'Netflix.com (10.69 USD)',
    });
  });

  it('marks income, transfers and cash without inventing a category', () => {
    const salary = byMerchant('Зарплата ТОВ Ромашка');
    expect(salary).toMatchObject({ kind: 'income', amount: 38000 });
    expect(salary.suggestedCategoryName).toBeUndefined();
    expect(salary.paymentMethod).toBeUndefined();
    expect(byMerchant('Переказ на картку').paymentMethod).toBe('transfer');
    expect(byMerchant('Банкомат').paymentMethod).toBeUndefined();
  });

  it('unticks jar movements both ways, but not a transfer from the bank', () => {
    expect(byMerchant('На банку «На відпустку»').skipReason).toBe('savings_movement');
    expect(byMerchant('З банки «На відпустку»').skipReason).toBe('savings_movement');
    expect(byMerchant('З банку «Аваль»').skipReason).toBeUndefined();
  });

  it('counts a zero-amount card check as ignored, not as a failure', () => {
    expect(ignoredRows).toBe(1);
    expect(countParseFailures(text, rows.length + ignoredRows!)).toBe(0);
  });

  it('reads the English header', () => {
    const en = monobank.parse(load('monobank-en.csv'));
    expect(en.rows).toEqual([
      expect.objectContaining({ kind: 'expense', amount: 12.5, currencyCode: 'USD', description: 'Cafe (500.00 UAH)' }),
    ]);
  });
});
