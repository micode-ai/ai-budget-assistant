import { inferPaymentMethodFromText, normalizePaymentMethod, cardLabelFromText } from './payment-method-text';

describe('inferPaymentMethodFromText', () => {
  it.each([
    // bank statements
    ['Płatność kartą Numer karty: 425125******8000', 'card', '•8000'],
    ['PLATNOSC KARTA', 'card', null],
    ['CARD_PAYMENT', 'card', null],
    ['Kartenzahlung girocard', 'card', null],
    ['MasterCard Payment', 'card', 'Mastercard'],
    ['Transakcja kartą VISA **** 1234', 'card', 'Visa •1234'],
    ['Оплата картой *4321', 'card', '•4321'],
    ['Оплата карткою', 'card', null],
    ['Przelew wychodzący', 'transfer', null],
    ['Płatność web - kod mobilny', 'transfer', null],
    ['BLIK zakup', 'transfer', null],
    ['SEPA-Lastschrift', 'transfer', null],
    ['Überweisung', 'transfer', null],
    ['TRANSFER', 'transfer', null],
    // receipts / pushes
    ['Forma płatności: Gotówka', 'cash', null],
    ['Zapłacono gotówką', 'cash', null],
    ['Barzahlung', 'cash', null],
    ['Наличные', 'cash', null],
  ])('%s → %s', (text, method, card) => {
    expect(inferPaymentMethodFromText(text)).toEqual({ method, card });
  });

  it.each([
    'Wypłata z bankomatu kartą 425125******8000',
    'ATM',
    'Снятие наличных в банкомате',
    'Geldautomat Bargeldauszahlung',
  ])('a cash withdrawal is never tagged: %s', (text) => {
    expect(inferPaymentMethodFromText(text).method).toBeNull();
  });

  it.each(['BIEDRONKA 5234 WARSZAWA', 'Zakupy spozywcze', 'Barcelona hotel', 'Картофель 3*1299', '', null, undefined])(
    'leaves unclear text blank: %s',
    (text) => {
      expect(inferPaymentMethodFromText(text as string)).toEqual({ method: null, card: null });
    },
  );
});

describe('normalizePaymentMethod', () => {
  it('keeps the four methods and reads free text', () => {
    expect(normalizePaymentMethod('CARD')).toBe('card');
    expect(normalizePaymentMethod('other')).toBe('other');
    expect(normalizePaymentMethod('Karta płatnicza')).toBe('card');
    expect(normalizePaymentMethod('gotówka')).toBe('cash');
  });

  it('never turns the unknown into "other"', () => {
    expect(normalizePaymentMethod('voucher?')).toBeNull();
    expect(normalizePaymentMethod(null)).toBeNull();
  });
});

describe('cardLabelFromText', () => {
  it('builds a label only from what is printed', () => {
    expect(cardLabelFromText('Visa xxxx5678')).toBe('Visa •5678');
    expect(cardLabelFromText('Karta płatnicza')).toBeNull();
  });
});
