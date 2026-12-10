import * as fs from 'fs';
import * as path from 'path';
import { PARSERS } from './registry';
import { buildExternalRef } from '../utils/build-external-ref';
import { paymentFieldsFor } from '../utils/payment-fields';

const parse = (id: string, file: string) => {
  const parser = PARSERS.find((p) => p.id === id)!;
  return parser.parse(fs.readFileSync(path.join(__dirname, '__fixtures__', file), 'utf-8')).rows;
};
const pay = (r: { paymentMethod?: string | null; paymentCard?: string | null }) => [r.paymentMethod, r.paymentCard];

describe('payment method read from the statement type (never the merchant)', () => {
  it('PKO: card payment with its masked card number, BLIK and transfers as transfer, income blank', () => {
    const rows = parse('pko', 'pko.csv');
    expect(pay(rows.find((r) => r.description === 'eLeclerc 01')!)).toEqual(['card', '•8000']);
    expect(pay(rows.find((r) => r.description.includes('ZABKA'))!)).toEqual(['card', '•8000']);
    expect(pay(rows.find((r) => r.description === 'doladowania.orange.pl')!)).toEqual(['transfer', undefined]);
    expect(pay(rows.find((r) => r.description === 'FIRMA TESTOWA')!)).toEqual(['transfer', undefined]);
    const income = rows.find((r) => r.kind === 'income')!;
    expect(income.paymentMethod).toBeUndefined();
  });

  it('mBank: reads Opis operacji and the card-number column', () => {
    const real = parse('mbank', 'mbank-real.csv');
    expect(pay(real[0])).toEqual(['card', 'Mastercard •3567']);
    expect(real[1].paymentMethod).toBeUndefined(); // ODSETKI (interest): unclear stays blank
    const simple = parse('mbank', 'mbank.csv');
    expect(simple.find((r) => r.description === 'Zakupy spozywcze')!.paymentMethod).toBe('card');
    expect(simple.filter((r) => r.kind === 'income').every((r) => r.paymentMethod === undefined)).toBe(true);
  });

  it('Revolut: Type column CARD_PAYMENT / TRANSFER; exchange and top-up stay blank', () => {
    const rows = parse('revolut', 'revolut.csv');
    expect(rows.find((r) => r.description === 'BIEDRONKA')!.paymentMethod).toBe('card');
    expect(rows.find((r) => r.description === 'Jan Kowalski')!.paymentMethod).toBe('transfer');
    expect(rows.filter((r) => r.description === 'Exchanged to EUR').every((r) => r.paymentMethod === undefined)).toBe(true);
    expect(rows.filter((r) => r.kind === 'income').every((r) => r.paymentMethod === undefined)).toBe(true);
  });

  it('Alior: operation wording and masked card, not the merchant line', () => {
    const rows = parse('alior', 'alior.txt');
    expect(pay(rows.find((r) => r.description.includes('Vinted'))!)).toEqual(['card', '•3660']);
    expect(rows.find((r) => r.description.includes('P2P'))!.paymentMethod).toBe('transfer');
    expect(rows.find((r) => r.description.startsWith('ZAKUP BILETU'))!.paymentMethod).toBeUndefined();
  });

  it('Erste: the wording before the merchant; a deposit machine income stays blank', () => {
    const rows = parse('erste', 'erste.txt');
    expect(pay(rows.find((r) => r.description.startsWith('CUKIERNIA'))!)).toEqual(['card', 'Visa •5334']);
    expect(rows.find((r) => r.description.startsWith('PRZELEW NA RACHUNEK'))!.paymentMethod).toBe('transfer');
    expect(rows.filter((r) => r.kind === 'income').every((r) => r.paymentMethod === undefined)).toBe(true);
  });

  it('PrivatBank: the masked Картка cell', () => {
    const rows = parse('privatbank', 'privatbank-ru.csv');
    expect(pay(rows[0])).toEqual(['card', '•0001']);
    expect(rows[1].paymentMethod).toBeUndefined();
  });

  it('banks with no type column leave the method blank (ING, Millennium, Pekao, Monefy)', () => {
    for (const [id, f] of [['ing', 'ing.csv'], ['millennium', 'millennium.csv'], ['pekao', 'pekao.csv'], ['monefy', 'monefy.csv']]) {
      expect(parse(id, f).every((r) => r.paymentMethod === undefined)).toBe(true);
    }
  });

  it('Wallet paymentType and Money Manager Account Type', () => {
    for (const [id, f] of [['wallet', 'wallet.csv'], ['moneymanager', 'moneymanager.csv']]) {
      const rows = parse(id, f);
      expect(rows.find((r) => r.description === 'Biedronka')!.paymentMethod).toBe('cash');
      expect(rows.find((r) => r.description === 'Spotify')!.paymentMethod).toBe('card');
      expect(rows.find((r) => r.kind === 'income')!.paymentMethod).toBeUndefined();
    }
    expect(parse('moneymanager', 'moneymanager-simple.csv').every((r) => r.paymentMethod === undefined)).toBe(true);
  });
});

describe('paymentFieldsFor', () => {
  it('never reads a merchant-like name as a card and ignores income and cash withdrawals', () => {
    expect(paymentFieldsFor('expense', 'Zakup', undefined)).toEqual({});
    expect(paymentFieldsFor('income', 'Płatność kartą')).toEqual({});
    expect(paymentFieldsFor('expense', 'Wypłata z bankomatu')).toEqual({});
    expect(paymentFieldsFor('expense', 'Płatność kartą', 'Numer karty: 425125******8000')).toEqual({
      paymentMethod: 'card',
      paymentCard: '•8000',
    });
  });

  it('is not an input of the dedup key', () => {
    const base = { kind: 'expense', date: '2026-05-22', amount: 64.1, description: 'eLeclerc 01' };
    expect(buildExternalRef('pko', base)).toBe(buildExternalRef('pko', { ...base, paymentMethod: 'card' } as typeof base));
    expect(buildExternalRef('pko', base)).toBe('bank:pko:2026-05-22:-6410:' + buildExternalRef('pko', base).split(':')[4]);
  });
});
