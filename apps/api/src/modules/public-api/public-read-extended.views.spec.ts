import { Prisma } from '@prisma/client';
import { decodeCursor } from './cursor.util';
import { PublicApiError } from './public-api-error';
import {
  ITEM_TOTALS_SCAN_CAP,
  readDebtSummary,
  readProductList,
  readProductPriceHistory,
  readProjectList,
  readSavingsGoals,
  readShoppingList,
  readShoppingLists,
  readTagList,
  receiptSearchTerms,
  searchReceiptItems,
} from './public-read-extended.views';

const D = (v: string | number) => new Prisma.Decimal(v);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const callArg = (m: jest.Mock, i: number): any => (m.mock.calls as unknown[][])[i][0];

function itemRow(id: string, date: string, over: Partial<{ total: string; disc: string; qty: string; cur: string }> = {}) {
  return {
    id,
    expenseId: `e-${id}`,
    description: 'PIELUCHY PAMPERS 4',
    canonicalName: 'pieluchy',
    quantity: D(over.qty ?? '1'),
    unitPrice: D(over.total ?? '49.99'),
    totalPrice: D(over.total ?? '49.99'),
    lineDiscount: D(over.disc ?? '0'),
    expense: { date: new Date(`${date}T00:00:00.000Z`), merchant: 'Rossmann', currencyCode: over.cur ?? 'PLN' },
  };
}

describe('searchReceiptItems', () => {
  it('pages over (date, id), scopes to the account, skips planned expenses and sums all matches per currency', async () => {
    const page = [itemRow('i3', '2026-12-10'), itemRow('i2', '2026-12-01', { disc: '10' }), itemRow('i1', '2026-11-01')];
    const all = [...page, itemRow('i0', '2026-10-01', { total: '20', cur: 'EUR', qty: '2' })];
    const findMany = jest.fn().mockResolvedValueOnce(page).mockResolvedValueOnce(all);
    const r = await searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 0, { search: 'pieluch', limit: 2 });

    const where = callArg(findMany, 0).where;
    expect(where.expense).toEqual({ accountId: 'acc-1', isDeleted: false, isPlanned: false });
    expect(where.isDeleted).toBe(false);
    expect(r.data.map((d) => d.id)).toEqual(['i3', 'i2']);
    expect(r.data[1]).toMatchObject({ paid: '39.99', line_discount: '10.00', merchant: 'Rossmann', product: 'pieluchy', date: '2026-12-01' });
    expect(r.has_more).toBe(true);
    expect(decodeCursor(r.next_cursor!, 2)).toEqual(['2026-12-01', 'i2']);
    expect(r.totals).toEqual([
      { currency: 'PLN', paid: '139.97', quantity: '3.000', lines: 3 },
      { currency: 'EUR', paid: '20.00', quantity: '2.000', lines: 1 },
    ]);
    expect(r.totals_truncated).toBe(false);
    expect(callArg(findMany, 1).take).toBe(ITEM_TOTALS_SCAN_CAP + 1);
  });

  it('`|` separates alternatives: each term is matched in the line and the product name', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    await searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 0, { search: 'benzyna | paliwo|бензин', limit: 5 });
    expect(callArg(findMany, 0).where.OR).toEqual(
      ['benzyna', 'paliwo', 'бензин'].flatMap((t) => [
        { description: { contains: t, mode: 'insensitive' } },
        { canonicalName: { contains: t, mode: 'insensitive' } },
      ]),
    );
  });

  it('receiptSearchTerms drops short and duplicate terms, caps the count, and falls back to the whole string', () => {
    expect(receiptSearchTerms('masło')).toEqual(['masło']);
    expect(receiptSearchTerms('pb|a||pb| on ')).toEqual(['pb', 'on']);
    expect(receiptSearchTerms('a|b')).toEqual(['a|b']);
    expect(receiptSearchTerms(Array.from({ length: 12 }, (_, i) => `t${i}`).join('|'))).toHaveLength(8);
  });

  it('a cursor narrows the page query but not the totals query', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const first = await searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 0, { search: 'x1', limit: 1 });
    expect(first.next_cursor).toBeNull();
    const cursor = Buffer.from(JSON.stringify(['2026-12-01', 'i2'])).toString('base64url');
    await searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 0, { search: 'x1', limit: 1, cursor });
    expect(callArg(findMany, 2).where.AND).toHaveLength(2);
    expect(callArg(findMany, 3).where.AND).toBeUndefined();
  });

  it('a forged cursor is invalid_cursor', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const cursor = Buffer.from(JSON.stringify(['not-a-date', 'i2'])).toString('base64url');
    await expect(searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 0, { search: 'x1', limit: 1, cursor })).rejects.toMatchObject({
      code: 'invalid_cursor',
    });
  });

  it('is refused at tier 1 before any query', async () => {
    const findMany = jest.fn();
    await expect(searchReceiptItems({ expenseItem: { findMany } } as never, 'acc-1', 1, { search: 'x1', limit: 1 })).rejects.toMatchObject({
      code: 'account_encrypted',
    });
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe('products', () => {
  const products = [
    { rawName: 'mleko', rawNames: ['mleko', 'mleko 2%'], canonicalName: 'mleko', purchaseCount: 9, lastSeen: '2026-12-01' },
    { rawName: 'masło', rawNames: ['masło'], canonicalName: 'masło', purchaseCount: 4, lastSeen: '2026-11-20' },
  ];

  it('filters by canonical or raw name', async () => {
    const r = await readProductList({ listProducts: jest.fn(async () => products) } as never, 'acc-1', 0, '2%');
    expect(r).toEqual({ data: [{ product: 'mleko', purchase_count: 9, last_bought: '2026-12-01' }], total: 1 });
  });

  it('an unknown product is not_found', async () => {
    const getProductDetail = jest.fn(async () => {
      throw new Error('Not found');
    });
    await expect(readProductPriceHistory({ getProductDetail } as never, 'acc-1', 0, 'nope')).rejects.toBeInstanceOf(PublicApiError);
  });

  it('keeps the newest 200 price points and maps stores', async () => {
    const pricePoints = Array.from({ length: 205 }, (_, i) => ({ itemId: `p${i}`, date: '2026-01-01', price: i, merchant: 'Lidl' }));
    const getProductDetail = jest.fn(async () => ({
      canonicalName: 'mleko',
      currency: 'PLN',
      purchaseCount: 205,
      stores: [{ merchantName: 'Lidl', latestPrice: 3.49, latestDate: '2026-12-01' }],
      pricePoints,
    }));
    const r = await readProductPriceHistory({ getProductDetail } as never, 'acc-1', 0, 'mleko');
    expect(r.price_points).toHaveLength(200);
    expect(r.price_points[0].unit_price).toBe('5.00');
    expect(r.price_points_truncated).toBe(true);
    expect(r.stores).toEqual([{ merchant: 'Lidl', latest_price: '3.49', latest_date: '2026-12-01' }]);
  });
});

describe('tags and projects', () => {
  it('null names at tier 1 and list them in encrypted_fields', async () => {
    const tag = { findMany: jest.fn(async () => [{ id: 't1', name: 'wakacje', color: null, icon: null, usageCount: 3 }]) };
    const r = await readTagList({ tag } as never, 'acc-1', 1);
    expect(r.data[0].name).toBeNull();
    expect(r.encrypted_fields).toEqual(['name']);
    expect(callArg(tag.findMany, 0).where).toEqual({ accountId: 'acc-1', isDeleted: false });

    const project = {
      findMany: jest.fn(async () => [
        { id: 'p1', name: 'Remont', color: null, icon: null, startDate: new Date('2026-01-01'), endDate: null, budget: D('5000'), currencyCode: 'PLN', isArchived: false },
      ]),
    };
    const p = await readProjectList({ project } as never, 'acc-1', 0, false);
    expect(p.data[0]).toMatchObject({ name: 'Remont', budget: '5000.00', start_date: '2026-01-01', end_date: null });
    expect(callArg(project.findMany, 0).where).toEqual({ accountId: 'acc-1', isDeleted: false, isArchived: false });
  });
});

describe('readDebtSummary', () => {
  const summary = {
    lent: [
      { id: 'a', type: 'lent', contactName: 'Ola', originalAmount: 50, currencyCode: 'PLN', totalRepaid: 50, remainingAmount: 0, status: 'paid', dueDate: null, date: new Date('2026-12-05'), description: 'kino', repayments: [{ id: 'r', amount: 50, date: new Date('2026-12-06'), description: 'zwrot' }] },
      { id: 'b', type: 'lent', contactName: 'Unknown', originalAmount: 30, currencyCode: 'PLN', totalRepaid: 0, remainingAmount: 30, status: 'active', dueDate: null, date: new Date('2026-11-01'), description: null, repayments: [] },
    ],
    borrowed: [],
    totals: {},
  };

  it('hides paid debts unless asked, and maps the placeholder name to null', async () => {
    const r = await readDebtSummary({ getDebtSummary: jest.fn(async () => summary) } as never, 'acc-1', 0, false);
    expect(r.data.map((d) => d.id)).toEqual(['b']);
    expect(r.data[0].contact_name).toBeNull();
    expect(r.totals).toEqual([{ currency: 'PLN', lent_remaining: '30.00', borrowed_remaining: '0.00' }]);
  });

  it('puts open debts before paid ones and masks text at tier 1', async () => {
    const r = await readDebtSummary({ getDebtSummary: jest.fn(async () => summary) } as never, 'acc-1', 1, true);
    expect(r.data.map((d) => d.id)).toEqual(['b', 'a']);
    expect(r.data[1]).toMatchObject({ contact_name: null, description: null, amount: '50.00', remaining: '0.00' });
    expect(r.data[1].repayments[0].description).toBeNull();
    expect(r.encrypted_fields).toEqual(['contact_name', 'description', 'repayments.description']);
  });
});

describe('shopping lists', () => {
  it('counts items per list', async () => {
    const prisma = {
      shoppingList: { findMany: jest.fn(async () => [{ id: 'l1', name: 'Dom', isDefault: true, isArchived: false, budgetCap: null }]) },
      shoppingListItem: {
        groupBy: jest.fn(async () => [
          { shoppingListId: 'l1', isChecked: false, _count: { _all: 3 } },
          { shoppingListId: 'l1', isChecked: true, _count: { _all: 2 } },
        ]),
      },
    };
    const r = await readShoppingLists(prisma as never, 'acc-1', false);
    expect(r.data[0]).toMatchObject({ items_total: 5, items_checked: 2 });
    expect(callArg(prisma.shoppingListItem.groupBy, 0).where.accountId).toBe('acc-1');
  });

  it('without an id reads the default live list; a missing one is not_found', async () => {
    const findFirst = jest.fn(async () => null);
    await expect(readShoppingList({ shoppingList: { findFirst } } as never, 'acc-1', undefined)).rejects.toMatchObject({ code: 'not_found' });
    expect(callArg(findFirst, 0).where).toEqual({ accountId: 'acc-1', isDeleted: false, isArchived: false });
  });

  it('an explicit id is still scoped to the account', async () => {
    const findFirst = jest.fn(async () => ({ id: 'l1', name: 'Dom', isDefault: true, isArchived: false, budgetCap: D('300') }));
    const findMany = jest.fn(async () => [{ id: 'i1', rawLabel: 'Mleko', canonicalName: 'mleko', quantity: D('2'), unitPrice: null, note: null, linkUrl: null, photoKey: null, isChecked: false }]);
    const r = await readShoppingList({ shoppingList: { findFirst }, shoppingListItem: { findMany } } as never, 'acc-1', 'l1');
    expect(callArg(findFirst, 0).where).toEqual({ accountId: 'acc-1', isDeleted: false, id: 'l1' });
    expect(r).toMatchObject({ budget_cap: '300.00', items_total: 1, items_truncated: false });
    expect(r.items[0]).toEqual({ id: 'i1', label: 'Mleko', product: 'mleko', quantity: '2.000', unit_price: null, note: null, link: null, has_photo: false, checked: false });
  });
});

describe('readSavingsGoals', () => {
  it('computes progress and remaining, active goals only by default', async () => {
    const findMany = jest.fn(async () => [
      { id: 'g1', name: 'Wakacje', targetAmount: D('8000'), currentAmount: D('2000'), currencyCode: 'PLN', deadline: new Date('2027-06-01'), status: 'active' },
    ]);
    const r = await readSavingsGoals({ savingsGoal: { findMany } } as never, 'acc-1', false);
    expect(r.data[0]).toMatchObject({ target: '8000.00', saved: '2000.00', remaining: '6000.00', progress_pct: 25, deadline: '2027-06-01' });
    expect(callArg(findMany, 0).where).toEqual({ accountId: 'acc-1', status: 'active' });
  });
});
