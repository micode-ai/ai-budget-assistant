import { normalizeBillDetails, normalizeUtilityDocument } from './utility-document.util';

const bill = {
  type: 'bill', kind: 'electricity', provider: ' Power Co ', currencyCode: 'pln',
  periodStart: '2026-11-12', periodEnd: '2026-12-12', consumption: 85, unit: 'kwh',
  meterFrom: 490.181, meterTo: 574.822, totalAmount: 133.1, dueDate: '2027-01-04',
  tariff: 'G11', product: null, contractEnd: '2028-09-10', estimated: false, yearConsumption: 111,
  charges: [
    { name: 'Trade', group: 'subscription', basis: 'fixed', quantity: 1, unitPrice: 16.18, net: 16.18, vatPercent: 23, gross: null },
    { name: 'Energy', group: 'energy', basis: 'usage', quantity: 85, unitPrice: 0.5018, net: 42.65, vatPercent: 23, gross: null },
    { name: 'Network fixed', group: 'delivery', basis: 'fixed', quantity: 1, unitPrice: 11.77, net: 11.77, vatPercent: 23, gross: null },
    { name: 'Network', group: 'delivery', basis: 'usage', quantity: 85, unitPrice: 0.3485, net: 29.62, vatPercent: 23, gross: null },
    { name: 'Levies', group: 'tax', basis: 'usage', quantity: 85, unitPrice: null, net: 3.7, vatPercent: 23, gross: null },
    { name: 'Capacity', group: 'tax', basis: 'fixed', quantity: 1, unitPrice: 4.29, net: 4.29, vatPercent: 23, gross: null },
  ],
  payments: [],
};

describe('normalizeUtilityDocument', () => {
  it('keeps a bill and sums its fixed charges gross', () => {
    expect(normalizeUtilityDocument(bill)).toMatchObject({
      type: 'bill', consumption: 85, fixedCost: 39.66,
      bill: { provider: 'Power Co', currencyCode: 'PLN', totalAmount: 133.1, tariff: 'G11', contractEnd: '2028-09-10', chargesComplete: true },
    });
  });

  it('gives no fixed part when a line has no price or the sum is not below the total', () => {
    const line = { name: 'x', basis: 'fixed', net: 5, vatPercent: null, gross: null };
    expect(normalizeUtilityDocument({ ...bill, charges: [...bill.charges, line] }).fixedCost).toBeNull();
    expect(normalizeUtilityDocument({ ...bill, totalAmount: 30 }).fixedCost).toBeNull();
    expect(normalizeUtilityDocument({ ...bill, charges: [] }).fixedCost).toBeNull();
  });

  it('drops impossible dates, a reversed period and a meter that runs backwards', () => {
    expect(normalizeUtilityDocument({ ...bill, dueDate: '2027-02-31' }).bill.dueDate).toBeNull();
    expect(normalizeUtilityDocument({ ...bill, periodEnd: '2026-10-01' })).toMatchObject({ periodStart: null, periodEnd: null });
    expect(normalizeUtilityDocument({ ...bill, meterTo: 1 })).toMatchObject({ meterFrom: null, meterTo: null });
  });

  it('orders a schedule and leaves out rows it cannot use', () => {
    const r = normalizeUtilityDocument({
      ...bill, type: 'payment_plan',
      payments: [{ dueDate: '2027-02-01', amount: 917 }, { dueDate: 'soon', amount: 5 }, { dueDate: '2027-01-01', amount: 874 }, { dueDate: '2027-03-01', amount: -1 }],
    });
    expect(r.payments).toEqual([{ dueDate: '2027-01-01', amount: 874 }, { dueDate: '2027-02-01', amount: 917 }]);
  });

  it('survives junk', () => {
    expect(normalizeUtilityDocument(null)).toMatchObject({ type: 'other', consumption: null, payments: [] });
  });

  it('says when the lines do not add up to the total', () => {
    expect(normalizeUtilityDocument({ ...bill, charges: bill.charges.slice(1) }).bill.chargesComplete).toBe(false);
  });

  it('stores only known fields of what a client sends back', () => {
    const stored = normalizeBillDetails({ provider: 'P', customer: 'Somebody', charges: [{ name: 'A', gross: -5, group: 'evil' }, 'junk'] });
    expect(stored).not.toHaveProperty('customer');
    expect(stored.charges).toEqual([expect.objectContaining({ name: 'A', gross: -5, group: 'other', basis: 'other' })]);
  });
});
