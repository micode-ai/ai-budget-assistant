import { NubankParser } from './nubank.parser';
import { OfxParser } from './ofx.parser';
import { detectParser } from './registry';
import { decodeCsvBuffer, isOfxText } from '../utils/encoding';

// Synthetic fixtures built from the layouts public importers describe; no user file has been seen.
const ACCOUNT = [
  'Data,Valor,Identificador,Descrição',
  '01/11/2026,-25.90,id-1,Compra no débito - PADARIA CENTRAL',
  '02/11/2026,-100.00,id-2,Transferência enviada pelo Pix - MARIA SILVA - •••.123.456-•• - BANCO X (0001) Agência: 1 Conta: 2-3',
  '03/11/2026,6200.00,id-3,Transferência recebida pelo Pix - EMPRESA LTDA - 00.000.000/0001-00',
  '04/11/2026,-900.00,id-4,Pagamento de fatura',
  '05/11/2026,-300.00,id-5,Aplicação RDB',
].join('\n');

const CARD = [
  'date,title,amount',
  '2026-11-01,Mercado Livre - Parcela 2/10,159.20',
  '2026-11-08,Pagamento recebido,-900.00',
  '2026-11-09,Estorno de Loja,-10.00',
].join('\n');

const lines = (t: string) => t.split('\n').map((l) => l.split(','));
const detect = (t: string) => detectParser(lines(t)[0], lines(t).slice(1, 4))?.id;

describe('NubankParser', () => {
  const parser = new NubankParser();

  it('is auto-detected for both layouts', () => {
    expect(detect(ACCOUNT)).toBe('nubank');
    expect(detect(CARD)).toBe('nubank');
  });

  it('does not claim a date,title,amount file whose spending is negative', () => {
    expect(detect('date,title,amount\n2026-11-01,Shop,-5.00\n2026-11-02,Cafe,-3.00')).toBeUndefined();
  });

  it('does not claim a signed file just because one row is positive', () => {
    expect(detect('date,title,amount\n2026-11-01,Salary,5000\n2026-11-02,Shop,-20')).toBeUndefined();
  });

  it('reads the account layout with its sign, method and merchant', () => {
    const { rows } = parser.parse(ACCOUNT);
    expect(rows[0]).toMatchObject({
      kind: 'expense', date: '2026-11-01', amount: 25.9, currencyCode: 'BRL',
      merchant: 'PADARIA CENTRAL', paymentMethod: 'card',
    });
    expect(rows[1]).toMatchObject({ kind: 'expense', merchant: 'MARIA SILVA', paymentMethod: 'transfer' });
    expect(rows[2]).toMatchObject({ kind: 'income', amount: 6200, merchant: 'EMPRESA LTDA' });
    expect(rows[2].paymentMethod).toBeUndefined();
  });

  it('marks a bill payment and a savings move instead of dropping them', () => {
    const { rows } = parser.parse(ACCOUNT);
    expect(rows.map((r) => r.skipReason)).toEqual([
      undefined, undefined, undefined, 'card_bill_payment', 'savings_movement',
    ]);
  });

  it('reads card purchases as positive, keeps the instalment, drops the payment received', () => {
    const { rows, ignoredRows } = parser.parse(CARD);
    expect(ignoredRows).toBe(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      kind: 'expense', amount: 159.2, paymentMethod: 'card',
      description: 'Mercado Livre - Parcela 2/10', merchant: 'Mercado Livre - Parcela 2/10',
    });
    expect(rows[1]).toMatchObject({ kind: 'income', amount: 10 });
  });

  it('returns nothing for a file it does not know', () => {
    expect(parser.parse('a,b\n1,2').rows).toEqual([]);
  });
});

const trn = (amount: string, memo: string, extra = '') =>
  `<STMTTRN><TRNTYPE>OTHER<DTPOSTED>20261103120000[-3:BRT]<TRNAMT>${amount}<FITID>x<MEMO>${memo}${extra}</STMTTRN>`;

const bank = (body: string, currency = 'BRL') =>
  `OFXHEADER:100\nDATA:OFXSGML\nCHARSET:1252\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>${currency}\n<BANKTRANLIST>\n${body}\n</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

const cardOfx = (body: string) =>
  `OFXHEADER:100\n<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CURDEF>BRL<BANKTRANLIST>${body}</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;

describe('OfxParser', () => {
  const parser = new OfxParser();

  it('reads an SGML bank statement, with either decimal separator', () => {
    const { rows } = parser.parse(
      bank([trn('-186.40', 'PAO DE ACUCAR'), trn('-50,00', 'PIX ENVIADO'), trn('6200.00', 'SALARIO')].join('\n')),
    );
    expect(rows.map((r) => [r.kind, r.amount, r.currencyCode, r.date])).toEqual([
      ['expense', 186.4, 'BRL', '2026-11-03'],
      ['expense', 50, 'BRL', '2026-11-03'],
      ['income', 6200, 'BRL', '2026-11-03'],
    ]);
    expect(rows[1].paymentMethod).toBe('transfer');
  });

  it('reads XML with closed tags and entities', () => {
    const { rows } = parser.parse(
      '<?xml version="1.0"?><?OFX OFXHEADER="200"?><OFX><STMTRS><CURDEF>USD</CURDEF><STMTTRN><DTPOSTED>20261101</DTPOSTED><TRNAMT>-4.50</TRNAMT><NAME>A&amp;W</NAME></STMTTRN></STMTRS></OFX>',
    );
    expect(rows).toEqual([expect.objectContaining({ description: 'A&W', currencyCode: 'USD', amount: 4.5 })]);
  });

  it('skips a row whose currency is unknown', () => {
    expect(parser.parse(bank(trn('-1.00', 'X'), '')).rows).toEqual([]);
  });

  it.each([
    ['standard', '-89.90', '900.00'],
    ['inverted', '89.90', '-900.00'],
  ])('reads a %s card statement and drops the payment received', (_n, purchase, payment) => {
    const { rows } = parser.parse(cardOfx(trn(purchase, 'Netflix') + trn(payment, 'Pagamento recebido')));
    expect(rows).toEqual([
      expect.objectContaining({ kind: 'expense', amount: 89.9, paymentMethod: 'card' }),
    ]);
  });

  it('reads an all-positive card export with no payment line as purchases', () => {
    const { rows } = parser.parse(cardOfx(trn('1.00', 'A') + trn('2.00', 'B') + trn('3.00', 'C')));
    expect(rows.map((r) => r.kind)).toEqual(['expense', 'expense', 'expense']);
  });

  it('does not take a phone bill for a card bill', () => {
    expect(parser.parse(bank(trn('-90.00', 'PGTO FATURA CLARO'))).rows[0].skipReason).toBeUndefined();
  });

  it('marks a bill payment on a bank statement', () => {
    const { rows } = parser.parse(bank(trn('-900.00', 'PGTO FATURA CARTAO')));
    expect(rows[0].skipReason).toBe('card_bill_payment');
  });

  it('keeps Portuguese letters of a Latin-1 file', () => {
    const buf = Buffer.from(bank(trn('-1.00', 'JOÃO ALIMENTAÇÃO')), 'latin1');
    const text = decodeCsvBuffer(buf);
    expect(isOfxText(text)).toBe(true);
    expect(parser.parse(text).rows[0].description).toBe('JOÃO ALIMENTAÇÃO');
  });
});
