import { INestApplication, NotFoundException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { json } from 'express';
import * as request from 'supertest';
import { CacheService } from '../../../common/cache/cache.service';
import { PrismaService } from '../../../database/prisma.service';
import { GLOBAL_PREFIX_EXCLUDED_ROUTES } from '../../../global-prefix-exclusions';
import { DebtsService } from '../../debts/debts.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { PriceHistoryService } from '../../price-history/price-history.service';
import { ShoppingListPhotoService } from '../../shopping-list/shopping-list-photo.service';
import { ShoppingListService } from '../../shopping-list/shopping-list.service';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { PublicWriteGuard } from '../guards/public-write.guard';
import { PublicApiRateLimitService } from '../public-api-rate-limit.service';
import { itemClientId } from '../public-shopping-write';
import { PublicDebtsGoalsController } from './public-debts-goals.controller';
import { PublicReceiptItemsController } from './public-receipt-items.controller';
import { PublicShoppingController } from './public-shopping.controller';

/**
 * ABA-991: the `/public/v1` routes over the MCP connector's views (receipt lines, products, tags,
 * projects, debts, savings goals, shopping lists). HTTP through the real guards, pipe and filter;
 * Prisma and the domain services are mocks.
 */

const TOKEN = 'aba_at_good-token';
const LIST_ID = '00000000-0000-4000-8000-0000000000c1';
const ITEM_ID = '00000000-0000-4000-8000-0000000000d1';
const KEY = '7d1f0e2a-3b4c-4d5e-8f60-718293a4b5c6';
const D = (v: string) => new Prisma.Decimal(v);

const ALL_SCOPES = ['expenses:read', 'debts:read', 'goals:read', 'shopping:read', 'shopping:write'];

function tokenRow(scopes: string[], encryptionTier = 0) {
  return {
    kind: 'access',
    expiresAt: new Date(Date.now() + 3_600_000),
    grant: {
      id: 'grant-1',
      userId: 'user-1',
      scopes,
      revokedAt: null,
      client: { id: 'client-db-1', name: 'AI Accounting', status: 'active', deletedAt: null, rateLimitPerGrant: null, rateLimitPerClient: null },
      user: {
        id: 'user-1',
        email: 'u@example.com',
        name: 'Mikhail',
        currencyCode: 'PLN',
        timezone: 'Europe/Warsaw',
        defaultAccountId: 'acc-1',
        isActive: true,
      },
      accounts: [{ accountId: 'acc-1', account: { encryptionTier, monthAnchorDay: null } }],
    },
  };
}

function itemRow(id: string) {
  return {
    id,
    expenseId: '00000000-0000-4000-8000-000000000001',
    description: 'BUTTER 82% 200G',
    canonicalName: 'butter 82%',
    quantity: D('2'),
    unitPrice: D('7.99'),
    totalPrice: D('15.98'),
    lineDiscount: D('2'),
    expense: { date: new Date('2026-10-31T00:00:00.000Z'), merchant: 'Corner Shop', currencyCode: 'PLN' },
  };
}

function debt(status: 'active' | 'paid', currencyCode = 'PLN') {
  return {
    id: `debt-${status}`,
    type: 'lent' as const,
    contactName: 'Anna',
    description: 'Tickets',
    originalAmount: 300,
    totalRepaid: status === 'paid' ? 300 : 100,
    remainingAmount: status === 'paid' ? 0 : 200,
    currencyCode,
    status,
    date: new Date('2026-11-01T00:00:00.000Z'),
    dueDate: null,
    repayments: [],
  };
}

describe('public ABA-991 routes (HTTP)', () => {
  let app: INestApplication;
  let token: ReturnType<typeof tokenRow>;
  let role: string;
  let list: Record<string, unknown> | null;

  const prisma = {
    oAuthToken: { findUnique: jest.fn(async () => token) },
    oAuthGrant: { updateMany: jest.fn(async () => ({ count: 1 })) },
    accountMember: { findUnique: jest.fn(async () => ({ role })) },
    account: { findUnique: jest.fn(async () => ({ id: 'acc-1', currencyCode: 'PLN', tripStatus: null })) },
    expenseItem: { findMany: jest.fn(async () => [itemRow('i-2'), itemRow('i-1')]) },
    tag: { findMany: jest.fn(async () => [{ id: 't-1', name: 'work', color: null, icon: null, usageCount: 3 }]) },
    project: {
      findMany: jest.fn(async () => [
        { id: 'p-1', name: 'Kitchen', color: null, icon: null, startDate: null, endDate: null, budget: D('2000'), currencyCode: 'PLN', isArchived: false },
      ]),
    },
    savingsGoal: {
      findMany: jest.fn(async () => [
        { id: 'g-1', name: 'Holiday', targetAmount: D('5000'), currentAmount: D('1250'), currencyCode: 'PLN', deadline: new Date('2027-06-30T00:00:00.000Z'), status: 'active' },
      ]),
    },
    shoppingList: {
      findMany: jest.fn(async () => [{ id: LIST_ID, name: 'Groceries', isDefault: true, isArchived: false, budgetCap: null }]),
      findFirst: jest.fn(async (_args: any) => list),
    },
    shoppingListItem: {
      groupBy: jest.fn(async () => [{ shoppingListId: LIST_ID, isChecked: false, _count: { _all: 2 } }]),
      findMany: jest.fn(async () => [
        { id: ITEM_ID, rawLabel: 'Butter', canonicalName: null, quantity: D('2'), unitPrice: D('7.99'), note: null, linkUrl: 'https://shop.example/butter', photoKey: 'k1', isChecked: false },
      ]),
      count: jest.fn(async () => 1),
    },
  };
  const priceHistory = {
    listProducts: jest.fn(async () => [
      { canonicalName: 'butter 82%', rawNames: ['BUTTER 82% 200G'], purchaseCount: 4, lastSeen: '2026-12-18' },
      { canonicalName: 'milk', rawNames: ['MILK 3.2%'], purchaseCount: 9, lastSeen: '2026-12-19' },
    ]),
    getProductDetail: jest.fn(async (_a: string, product: string) => {
      if (product !== 'butter 82%') throw new Error('Not found');
      return {
        canonicalName: 'butter 82%',
        currency: 'PLN',
        purchaseCount: 4,
        stores: [{ merchantName: 'Corner Shop', latestPrice: 7.49, latestDate: '2026-12-18' }],
        pricePoints: [{ date: '2026-12-18', merchant: 'Corner Shop', price: 7.99, paidPrice: 6.99 }],
      };
    }),
  };
  const debts = { getDebtSummary: jest.fn(async () => ({ lent: [debt('active'), debt('paid', 'EUR')], borrowed: [] })) };
  const shopping = {
    resolveOrCreateDefaultForAdd: jest.fn(async () => ({ id: LIST_ID })),
    createList: jest.fn(async (_acc: string, _u: string, _dto: { clientId: string; name: string }) => ({ id: LIST_ID })),
    addItem: jest.fn(async (_acc: string, _u: string, listId: string, _dto: { clientId: string; rawLabel: string }) => {
      if (listId !== LIST_ID) throw new NotFoundException('List not found');
      return { id: ITEM_ID, shoppingListId: LIST_ID };
    }),
    updateItem: jest.fn(async (_acc: string, id: string, dto: { isChecked?: boolean }) => {
      if (id !== ITEM_ID) throw new NotFoundException('Item not found');
      return { id: ITEM_ID, rawLabel: 'Butter', quantity: 1, unitPrice: 7.5, note: null, isChecked: dto.isChecked ?? false };
    }),
    deleteItem: jest.fn(async (_acc: string, id: string) => {
      if (id !== ITEM_ID) throw new NotFoundException('Item not found');
    }),
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [PublicReceiptItemsController, PublicDebtsGoalsController, PublicShoppingController],
      providers: [
        PublicApiAuthGuard,
        PublicApiEnabledGuard,
        PublicApiExceptionFilter,
        PublicWriteGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: PriceHistoryService, useValue: priceHistory },
        { provide: DebtsService, useValue: debts },
        { provide: ShoppingListService, useValue: shopping },
        { provide: ShoppingListPhotoService, useValue: { set: jest.fn(), remove: jest.fn() } },
        { provide: CacheService, useValue: { setIfAbsent: jest.fn(async () => false) } },
        { provide: PublicApiRateLimitService, useValue: { check: jest.fn(async () => ({ limit: 120, remaining: 119 })) } },
        { provide: ConfigService, useValue: { get: () => 'true' } },
      ],
    }).compile();
    app = mod.createNestApplication({ bodyParser: false });
    app.use(json());
    app.setGlobalPrefix('api/v1', { exclude: GLOBAL_PREFIX_EXCLUDED_ROUTES });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    token = tokenRow(ALL_SCOPES);
    role = 'owner';
    list = { id: LIST_ID, name: 'Groceries', isDefault: true, isArchived: false, budgetCap: null };
    jest.clearAllMocks();
  });

  const server = () => app.getHttpServer();
  const get = (path: string) => request(server()).get(path).set('Authorization', `Bearer ${TOKEN}`);
  const send = (method: 'post' | 'patch' | 'delete', path: string) => request(server())[method](path).set('Authorization', `Bearer ${TOKEN}`);

  describe('scopes', () => {
    it.each([
      ['get', '/public/v1/receipt-items?search=butter', 'expenses:read'],
      ['get', '/public/v1/products', 'expenses:read'],
      ['get', '/public/v1/products/price-history?product=milk', 'expenses:read'],
      ['get', '/public/v1/tags', 'expenses:read'],
      ['get', '/public/v1/projects', 'expenses:read'],
      ['get', '/public/v1/debts', 'debts:read'],
      ['get', '/public/v1/savings-goals', 'goals:read'],
      ['get', '/public/v1/shopping-lists', 'shopping:read'],
      ['get', '/public/v1/shopping-lists/default', 'shopping:read'],
      ['get', `/public/v1/shopping-lists/${LIST_ID}`, 'shopping:read'],
      ['post', '/public/v1/shopping-lists', 'shopping:write'],
      ['post', '/public/v1/shopping-lists/items', 'shopping:write'],
      ['patch', `/public/v1/shopping-list-items/${ITEM_ID}`, 'shopping:write'],
      ['delete', `/public/v1/shopping-list-items/${ITEM_ID}`, 'shopping:write'],
    ] as const)('%s %s needs %s', async (method, path, scope) => {
      token = tokenRow(ALL_SCOPES.filter((s) => s !== scope));
      const req = method === 'get' ? get(path) : send(method, path).send({ items: [{ label: 'x' }], checked: true });
      const res = await req;
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('insufficient_scope');
    });

    it('shopping:read does not let an app write', async () => {
      token = tokenRow(['shopping:read']);
      const res = await send('post', '/public/v1/shopping-lists/items').send({ items: [{ label: 'Butter' }] });
      expect(res.status).toBe(403);
      expect(shopping.addItem).not.toHaveBeenCalled();
    });
  });

  describe('receipt lines and products', () => {
    it('searches lines with per-currency totals over every match', async () => {
      const res = await get('/public/v1/receipt-items?search=butter&date_from=2026-01-01&date_to=2026-12-31&limit=1');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toEqual({
        id: 'i-2',
        expense_id: '00000000-0000-4000-8000-000000000001',
        date: '2026-10-31',
        merchant: 'Corner Shop',
        description: 'BUTTER 82% 200G',
        product: 'butter 82%',
        quantity: '2.000',
        unit_price: '7.99',
        total_price: '15.98',
        line_discount: '2.00',
        paid: '13.98',
        currency: 'PLN',
      });
      expect(res.body.has_more).toBe(true);
      expect(typeof res.body.next_cursor).toBe('string');
      expect(res.body.totals).toEqual([{ currency: 'PLN', paid: '27.96', quantity: '4.000', lines: 2 }]);
      expect(res.body.totals_truncated).toBe(false);
    });

    it('requires search of at least 2 characters and refuses unknown params', async () => {
      expect((await get('/public/v1/receipt-items')).body.error.code).toBe('validation_failed');
      expect((await get('/public/v1/receipt-items?search=b')).status).toBe(400);
      expect((await get('/public/v1/receipt-items?search=butter&merchant=x')).status).toBe(400);
      expect((await get('/public/v1/receipt-items?search=butter&date_from=2026-12-01&date_to=2026-11-01')).status).toBe(400);
    });

    it.each(['/public/v1/receipt-items?search=butter', '/public/v1/products', '/public/v1/products/price-history?product=milk'])(
      'a tier-1 account is refused on %s',
      async (path) => {
        token = tokenRow(ALL_SCOPES, 1);
        const res = await get(path);
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('account_encrypted');
      },
    );

    it('lists products, filtered by search', async () => {
      const res = await get('/public/v1/products?search=BUTTER');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: [{ product: 'butter 82%', purchase_count: 4, last_bought: '2026-12-18' }], total: 1 });
    });

    it('price history of a known product; an unknown one is 404', async () => {
      const ok = await get(`/public/v1/products/price-history?product=${encodeURIComponent('butter 82%')}`);
      expect(ok.status).toBe(200);
      expect(ok.body).toEqual({
        product: 'butter 82%',
        currency: 'PLN',
        purchase_count: 4,
        stores: [{ merchant: 'Corner Shop', latest_price: '7.49', latest_date: '2026-12-18' }],
        price_points: [{ date: '2026-12-18', merchant: 'Corner Shop', unit_price: '7.99', paid_unit_price: '6.99' }],
        price_points_truncated: false,
      });
      const missing = await get('/public/v1/products/price-history?product=milk');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('not_found');
    });
  });

  describe('tags, projects, debts, goals', () => {
    it('tags and projects; tier 1 nulls the names', async () => {
      expect((await get('/public/v1/tags')).body).toEqual({
        data: [{ id: 't-1', name: 'work', color: null, icon: null, usage_count: 3 }],
        encrypted_fields: [],
      });
      token = tokenRow(ALL_SCOPES, 1);
      const projects = await get('/public/v1/projects');
      expect(projects.status).toBe(200);
      expect(projects.body.data[0]).toMatchObject({ id: 'p-1', name: null, budget: '2000.00', currency: 'PLN', archived: false });
      expect(projects.body.encrypted_fields.length).toBeGreaterThan(0);
    });

    it('include_archived=false is false, not the truthy string', async () => {
      await get('/public/v1/projects?include_archived=false');
      expect(prisma.project.findMany.mock.calls[0]).toEqual([expect.objectContaining({ where: { accountId: 'acc-1', isDeleted: false, isArchived: false } })]);
      await get('/public/v1/projects?include_archived=true');
      expect(prisma.project.findMany.mock.calls[1]).toEqual([expect.objectContaining({ where: { accountId: 'acc-1', isDeleted: false } })]);
      expect((await get('/public/v1/projects?include_archived=yes')).status).toBe(400);
    });

    it('debts: open only by default, totals per currency over every debt', async () => {
      const res = await get('/public/v1/debts');
      expect(res.status).toBe(200);
      expect(res.body.data.map((d: { id: string }) => d.id)).toEqual(['debt-active']);
      expect(res.body.totals).toEqual([
        { currency: 'PLN', lent_remaining: '200.00', borrowed_remaining: '0.00' },
        { currency: 'EUR', lent_remaining: '0.00', borrowed_remaining: '0.00' },
      ]);
      const all = await get('/public/v1/debts?include_paid=true');
      expect(all.body.data.map((d: { id: string }) => d.id)).toEqual(['debt-active', 'debt-paid']);
    });

    it('savings goals', async () => {
      const res = await get('/public/v1/savings-goals?include_closed=false');
      expect(res.status).toBe(200);
      expect(res.body.data[0]).toEqual({
        id: 'g-1',
        name: 'Holiday',
        target: '5000.00',
        saved: '1250.00',
        remaining: '3750.00',
        progress_pct: 25,
        currency: 'PLN',
        deadline: '2027-06-30',
        status: 'active',
      });
    });
  });

  describe('shopping lists', () => {
    it('lists lists with counts; the default list; one list by id', async () => {
      expect((await get('/public/v1/shopping-lists')).body.data[0]).toEqual({
        id: LIST_ID,
        name: 'Groceries',
        is_default: true,
        archived: false,
        budget_cap: null,
        items_total: 2,
        items_checked: 0,
      });
      const def = await get('/public/v1/shopping-lists/default');
      expect(def.status).toBe(200);
      expect(prisma.shoppingList.findFirst.mock.calls[0][0].where).toEqual({ accountId: 'acc-1', isDeleted: false, isArchived: false });
      expect(def.body.items[0]).toEqual({ id: ITEM_ID, label: 'Butter', product: null, quantity: '2.000', unit_price: '7.99', note: null, link: 'https://shop.example/butter', has_photo: true, checked: false });
      await get(`/public/v1/shopping-lists/${LIST_ID}`);
      expect(prisma.shoppingList.findFirst.mock.calls[1][0].where).toEqual({ accountId: 'acc-1', isDeleted: false, id: LIST_ID });
    });

    it('a missing list is 404', async () => {
      list = null;
      const res = await get(`/public/v1/shopping-lists/${LIST_ID}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('not_found');
    });

    it('creates a list; a bad name or address is 400', async () => {
      const res = await send('post', '/public/v1/shopping-lists').set('Idempotency-Key', KEY).send({ name: ' Groceries ' });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(LIST_ID);
      expect(shopping.createList.mock.calls[0]).toEqual(['acc-1', 'user-1', { clientId: expect.any(String), name: 'Groceries' }]);
      expect((await send('post', '/public/v1/shopping-lists').send({ name: ' ' })).status).toBe(400);
      expect((await send('post', '/public/v1/shopping-lists').send({ name: 'x'.repeat(61) })).status).toBe(400);
      for (const bad of [{ link: 'javascript:alert(1)' }, { photo_url: 'http://shop.example/a.jpg' }]) {
        expect((await send('post', '/public/v1/shopping-lists/items').send({ items: [{ label: 'x', ...bad }] })).status).toBe(400);
      }
      expect(shopping.addItem).not.toHaveBeenCalled();
    });

    it('adds items to the default list and answers the list', async () => {
      const res = await send('post', '/public/v1/shopping-lists/items').send({ items: [{ label: ' Butter ', quantity: 2, unit_price: 7.99 }, { label: 'Milk' }] });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(LIST_ID);
      expect(shopping.resolveOrCreateDefaultForAdd).toHaveBeenCalledWith('acc-1', 'user-1');
      expect(shopping.addItem).toHaveBeenCalledTimes(2);
      expect(shopping.addItem.mock.calls[0][3]).toEqual(expect.objectContaining({ rawLabel: 'Butter', quantity: 2, unitPrice: 7.99 }));
    });

    it('an Idempotency-Key derives the same item client ids on a retry', async () => {
      const body = { list_id: LIST_ID, items: [{ label: 'Butter' }, { label: 'Milk' }] };
      await send('post', '/public/v1/shopping-lists/items').set('Idempotency-Key', KEY).send(body);
      await send('post', '/public/v1/shopping-lists/items').set('Idempotency-Key', KEY).send(body);
      const ids = shopping.addItem.mock.calls.map((c) => c[3].clientId);
      expect(ids).toEqual([itemClientId(KEY, 0), itemClientId(KEY, 1), itemClientId(KEY, 0), itemClientId(KEY, 1)]);
      expect(shopping.resolveOrCreateDefaultForAdd).not.toHaveBeenCalled();
    });

    it('refuses a bad key, a bad body, an unknown list, a tier-1 account and a viewer', async () => {
      const ok = { items: [{ label: 'Butter' }] };
      expect((await send('post', '/public/v1/shopping-lists/items').set('Idempotency-Key', 'nope').send(ok)).status).toBe(400);
      expect((await send('post', '/public/v1/shopping-lists/items').send({ items: [] })).status).toBe(400);
      expect((await send('post', '/public/v1/shopping-lists/items').send({ items: [{ label: 'x', quantity: 0 }] })).status).toBe(400);
      expect((await send('post', '/public/v1/shopping-lists/items').send({ items: [{ label: 'x', extra: 1 }] })).status).toBe(400);
      const unknown = await send('post', '/public/v1/shopping-lists/items').send({ list_id: '00000000-0000-4000-8000-0000000000ff', items: [{ label: 'x' }] });
      expect(unknown.status).toBe(404);
      token = tokenRow(ALL_SCOPES, 1);
      const enc = await send('post', '/public/v1/shopping-lists/items').send(ok);
      expect(enc.body.error.code).toBe('account_encrypted');
      token = tokenRow(ALL_SCOPES);
      role = 'viewer';
      expect((await send('post', '/public/v1/shopping-lists/items').send(ok)).status).toBe(403);
      expect(shopping.addItem.mock.calls.every((c) => c[2] === '00000000-0000-4000-8000-0000000000ff')).toBe(true);
    });

    it('PATCH changes an item and answers decimal strings; an empty body is 400; another id is 404', async () => {
      const res = await send('patch', `/public/v1/shopping-list-items/${ITEM_ID}`).send({ checked: true, note: null });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ id: ITEM_ID, label: 'Butter', quantity: '1.000', unit_price: '7.50', note: null, link: null, has_photo: false, checked: true });
      expect(shopping.updateItem).toHaveBeenCalledWith('acc-1', ITEM_ID, expect.objectContaining({ isChecked: true, note: null }));
      expect((await send('patch', `/public/v1/shopping-list-items/${ITEM_ID}`).send({})).body.error.code).toBe('validation_failed');
      const missing = await send('patch', '/public/v1/shopping-list-items/other').send({ checked: true });
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('not_found');
    });

    it('DELETE removes an item (204); another id is 404', async () => {
      expect((await send('delete', `/public/v1/shopping-list-items/${ITEM_ID}`)).status).toBe(204);
      expect(shopping.deleteItem).toHaveBeenCalledWith('acc-1', ITEM_ID);
      expect((await send('delete', '/public/v1/shopping-list-items/other')).status).toBe(404);
    });
  });
});
