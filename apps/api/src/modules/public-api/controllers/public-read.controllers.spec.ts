import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { json } from 'express';
import * as request from 'supertest';
import { CacheService } from '../../../common/cache/cache.service';
import { PrismaService } from '../../../database/prisma.service';
import { GLOBAL_PREFIX_EXCLUDED_ROUTES } from '../../../global-prefix-exclusions';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { PublicApiRateLimitService } from '../public-api-rate-limit.service';
import { PublicExpenseWriteAdapter } from '../public-expense-write.adapter';
import { PublicAccountController } from './public-account.controller';
import { PublicCategoriesController } from './public-categories.controller';
import { PublicExpensesController } from './public-expenses.controller';

const TOKEN = 'aba_at_good-token';
const EXP_ID = '00000000-0000-4000-8000-000000000001';

function tokenRow(scopes: string[], encryptionTier = 0) {
  return {
    kind: 'access',
    expiresAt: new Date(Date.now() + 3_600_000),
    grant: {
      id: 'grant-1',
      userId: 'user-1',
      accountId: 'acc-1',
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
      account: { encryptionTier, monthAnchorDay: null },
    },
  };
}

function expenseRow() {
  const D = (v: string) => new Prisma.Decimal(v);
  return {
    id: EXP_ID,
    userId: 'user-1',
    amount: D('12.5'),
    currencyCode: 'PLN',
    date: new Date('2026-10-31T00:00:00.000Z'),
    time: null,
    categoryId: null,
    description: 'Groceries',
    merchant: 'Biedronka',
    notes: null,
    locationLat: null,
    locationLng: null,
    locationName: null,
    discountAmount: null,
    depositAmount: null,
    isDebt: false,
    isDebtRepayment: false,
    isSplitReceivable: false,
    isRecurring: false,
    source: 'manual',
    createdAt: new Date('2026-10-31T12:00:00.000Z'),
    updatedAt: new Date('2026-10-31T12:00:00.000Z'),
    user: { name: 'Mikhail' },
    createdByOAuthClient: null,
    expenseTags: [],
    projectExpenses: [],
    categorySplits: [],
    items: [],
  };
}

describe('public read controllers (HTTP)', () => {
  let app: INestApplication;
  let token: ReturnType<typeof tokenRow>;
  let expenses: ReturnType<typeof expenseRow>[];
  let detail: ReturnType<typeof expenseRow> | null;

  const prisma = {
    oAuthToken: { findUnique: jest.fn(async () => token) },
    accountMember: { findUnique: jest.fn(async () => ({ role: 'owner' })) },
    oAuthGrant: { updateMany: jest.fn(async () => ({ count: 1 })) },
    account: { findUnique: jest.fn(async () => ({ id: 'acc-1', name: 'Home', type: 'personal', currencyCode: 'PLN' })) },
    expense: {
      findMany: jest.fn(async (args: any) => (args.select?.id && Object.keys(args.select).length === 1 ? [] : expenses)),
      findFirst: jest.fn(async () => detail),
    },
    // The query filters (publicCategoryWhere); the mock returns what such a query yields.
    category: {
      findMany: jest.fn(async () => [
        { id: 'c-1', name: 'Food', parentId: null, icon: 'food', color: '#f00', type: 'expense' },
        { id: 'c-3', name: 'Snacks', parentId: 'c-1', icon: null, color: null, type: 'expense' },
      ]),
    },
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [PublicAccountController, PublicCategoriesController, PublicExpensesController],
      providers: [
        PublicApiAuthGuard,
        PublicApiEnabledGuard,
        PublicApiExceptionFilter,
        { provide: PrismaService, useValue: prisma },
        { provide: PublicExpenseWriteAdapter, useValue: {} },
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
    token = tokenRow(['expenses:read', 'categories:read']);
    expenses = [expenseRow()];
    detail = expenseRow();
    jest.clearAllMocks();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path).set('Authorization', `Bearer ${TOKEN}`);

  describe('GET /public/v1/account', () => {
    it('needs no scope and never returns an e-mail', async () => {
      token = tokenRow([]);
      const res = await get('/public/v1/account');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: 'acc-1',
        name: 'Home',
        type: 'personal',
        base_currency: 'PLN',
        role: 'owner',
        encryption: 'none',
        read_only: false,
        user: { id: 'user-1', name: 'Mikhail', base_currency: 'PLN' },
      });
      expect(JSON.stringify(res.body)).not.toContain('@');
    });

    it('a tier 1 account is text-encrypted and read-only', async () => {
      token = tokenRow([], 1);
      const res = await get('/public/v1/account');
      expect(res.body).toMatchObject({ encryption: 'text', read_only: true });
    });
  });

  describe('GET /public/v1/categories', () => {
    it('lists exactly what an expense write accepts: account-owned, live, expense type; snake_case', async () => {
      const res = await get('/public/v1/categories');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        data: [
          { id: 'c-1', name: 'Food', parent_id: null, icon: 'food', color: '#f00', type: 'expense', encrypted_fields: [] },
          { id: 'c-3', name: 'Snacks', parent_id: 'c-1', icon: null, color: null, type: 'expense', encrypted_fields: [] },
        ],
      });
      expect(prisma.category.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          // No `isSystem` branch: a global system row cannot be stored by the write path (Ruling 19).
          where: { accountId: 'acc-1', type: 'expense', isDeleted: false },
          select: { id: true, name: true, parentId: true, icon: true, color: true, type: true },
        }),
      );
    });

    it('a tier 1 account withholds category names and lists them', async () => {
      token = tokenRow(['categories:read'], 1);
      const res = await get('/public/v1/categories');
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([
        { id: 'c-1', name: null, parent_id: null, icon: 'food', color: '#f00', type: 'expense', encrypted_fields: ['name'] },
        { id: 'c-3', name: null, parent_id: 'c-1', icon: null, color: null, type: 'expense', encrypted_fields: ['name'] },
      ]);
    });

    it('requires categories:read', async () => {
      token = tokenRow(['expenses:read']);
      const res = await get('/public/v1/categories');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('insufficient_scope');
    });
  });

  describe('GET /public/v1/expenses', () => {
    it('returns a page without items', async () => {
      const res = await get('/public/v1/expenses');
      expect(res.status).toBe(200);
      expect(res.body.has_more).toBe(false);
      expect(res.body.next_cursor).toBeNull();
      expect(res.body.data[0]).toMatchObject({ id: EXP_ID, amount: '12.50', date: '2026-10-31', has_receipt: false });
      expect(res.body.data[0]).not.toHaveProperty('items');
    });

    it('requires expenses:read', async () => {
      token = tokenRow(['categories:read']);
      const res = await get('/public/v1/expenses');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('insufficient_scope');
    });

    it.each([
      ['limit above 200', 'limit=201', 'limit'],
      ['limit 0', 'limit=0', 'limit'],
      ['a non-numeric limit', 'limit=abc', 'limit'],
      ['a datetime date_from', 'date_from=2026-10-01T00:00:00Z', 'date_from'],
      ['an impossible date_to', 'date_to=2026-02-30', 'date_to'],
      ['a non-uuid category_id', 'category_id=food', 'category_id'],
      ['a non-uuid project_id', 'project_id=1', 'project_id'],
      ['an unknown parameter', 'page=2', 'page'],
    ])('rejects %s with validation_failed', async (_label, qs, field) => {
      const res = await get(`/public/v1/expenses?${qs}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('validation_failed');
      expect(Object.keys(res.body.error.details.fields)).toContain(field);
    });

    it('a malformed cursor is invalid_cursor', async () => {
      const res = await get('/public/v1/expenses?cursor=nope!');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('invalid_cursor');
    });

    it('a tier 1 account withholds text fields', async () => {
      token = tokenRow(['expenses:read'], 1);
      const res = await get('/public/v1/expenses');
      expect(res.body.data[0]).toMatchObject({ description: null, merchant: null, amount: '12.50' });
      expect(res.body.data[0].encrypted_fields).toEqual([
        'description',
        'notes',
        'merchant',
        'location.name',
        'items.description',
        'tags.name',
        'project.name',
      ]);
    });

    it.each(['merchant=bied', 'search=groc'])('a tier 1 account refuses the %s filter (no oracle on withheld text)', async (qs) => {
      token = tokenRow(['expenses:read'], 1);
      const res = await get(`/public/v1/expenses?${qs}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('account_encrypted');
      expect(prisma.expense.findMany).not.toHaveBeenCalled();
    });
  });

  describe('GET /public/v1/expenses/:id', () => {
    it('returns the expense with items', async () => {
      const res = await get(`/public/v1/expenses/${EXP_ID}`);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: EXP_ID, items: [] });
      expect(prisma.expense.findFirst.mock.calls[0]).toBeDefined();
    });

    it('a tier 1 account withholds line-item descriptions, tag and project names', async () => {
      token = tokenRow(['expenses:read'], 1);
      detail = {
        ...expenseRow(),
        expenseTags: [{ tag: { id: 'tag-1', name: 'work' } }],
        projectExpenses: [{ project: { id: 'proj-1', name: 'Trip' } }],
        items: [
          {
            id: 'item-1',
            description: 'MLEKO 2% 1L',
            quantity: new Prisma.Decimal('1'),
            unitPrice: new Prisma.Decimal('3.5'),
            totalPrice: new Prisma.Decimal('3.5'),
            lineDiscount: new Prisma.Decimal('0'),
            categoryId: null,
          },
        ],
      } as any;
      const res = await get(`/public/v1/expenses/${EXP_ID}`);
      expect(res.status).toBe(200);
      expect(res.body.items[0]).toMatchObject({ id: 'item-1', description: null, total_price: '3.50' });
      expect(res.body.tags).toEqual([{ id: 'tag-1', name: null }]);
      expect(res.body.project).toEqual({ id: 'proj-1', name: null });
      expect(JSON.stringify(res.body)).not.toMatch(/MLEKO|"work"|"Trip"|Groceries|Biedronka/);
      expect(res.body.encrypted_fields).toEqual(expect.arrayContaining(['items.description', 'tags.name', 'project.name']));
    });

    it('404s not_found when missing (deleted, planned, other account all look the same)', async () => {
      detail = null;
      const res = await get(`/public/v1/expenses/${EXP_ID}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('not_found');
    });
  });
});
