import { baseProductName, itemPerUnit, resolvePackMeasure } from './unit-price.util';

const measure = (description: string, extra: Record<string, unknown> = {}) =>
  resolvePackMeasure({ description, quantity: 1, unitPrice: 5, totalPrice: 5, ...extra });

describe('resolvePackMeasure', () => {
  it.each([
    ['Mleko 3,2% 1L', 1, 'l'],
    ['SER GOUDA 250G', 0.25, 'kg'],
    ['Woda 1,5 l', 1.5, 'l'],
    ['Piwo 500ml', 0.5, 'l'],
    ['Szynka 10 dag', 0.1, 'kg'],
    ['SERK DANIO 4×130G', 0.52, 'kg'],
    ['Woda 6x1,5L', 9, 'l'],
    ['Jogurt 150g x4', 0.6, 'kg'],
    ['Cukier 1kg.', 1, 'kg'],
  ])('%s', (text, amount, unit) => {
    const result = measure(text);
    expect(result?.unit).toBe(unit);
    expect(result?.amount).toBeCloseTo(amount as number, 6);
  });

  it.each([
    'Chleb wiejski',
    'MLEKO 1L 6SZT',
    'Kawa 250g + 50g',
    'Router 5G',
    'Telefon 128GB',
    'Jaja L 10szt',
    'Mleko 3,2%',
    'Pampers 4 9-15KG 46szt',
    'Fotelik 7-18 kg',
    'Pieluchy 9 – 15 kg',
  ])('yields nothing for %s', (text) => {
    expect(measure(text)).toBeNull();
  });

  it('does not apply the multiplier when it is the quantity', () => {
    expect(measure('Danio 4x130g', { quantity: 4 })?.amount).toBeCloseTo(0.13);
    expect(measure('MLEKO 1L 6SZT', { quantity: 6 })?.amount).toBe(1);
  });

  it('prefers the raw line over the stripped product name', () => {
    expect(
      measure('SERK DANIO 4×130G', { canonicalName: 'Danio 130g' })?.amount,
    ).toBeCloseTo(0.52);
  });

  it('falls back to the product name when the line has no size', () => {
    expect(measure('MLEKO LACIATE', { canonicalName: 'Mleko Łaciate 1L' })?.amount).toBe(1);
  });

  it('treats a weighed "kg" line as priced per kg', () => {
    const item = { description: 'BANANY LUZ kg', quantity: 0.5, unitPrice: 6, totalPrice: 3 };
    expect(itemPerUnit(item)).toEqual({ price: 6, unit: 'kg' });
  });

  it('rejects a weighed line whose unit price does not add up', () => {
    expect(
      resolvePackMeasure({ description: 'Banany kg', quantity: 0.5, unitPrice: 0, totalPrice: 3 }),
    ).toBeNull();
  });

  it('rejects a fractional quantity next to a pack size, or without any marker', () => {
    expect(measure('Ser 250g', { quantity: 0.437 })).toBeNull();
    expect(measure('Banany', { quantity: 0.437 })).toBeNull();
  });
});

describe('itemPerUnit', () => {
  it('divides the per-unit price of a multi-buy line by the size', () => {
    expect(itemPerUnit({ description: 'Ser 250g', quantity: 2, totalPrice: 10 })).toEqual({
      price: 20,
      unit: 'kg',
    });
  });
});

describe('baseProductName', () => {
  it('matches different pack sizes of one product', () => {
    expect(baseProductName('Mleko Łaciate 3,2% 1L')).toBe(baseProductName('Mleko Łaciate 3,2% 500ml'));
    expect(baseProductName('Mleko Łaciate 2% 1L')).not.toBe(baseProductName('Mleko Łaciate 3,2% 1L'));
  });
});
