import { Logger } from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { PublicApiError } from '../public-api/public-api-error';
import { listPublicExpenses, getPublicExpense } from '../public-api/public-expenses.query';
import { listPublicIncomes } from '../public-api/public-incomes.query';
import { toPublicExpense } from '../public-api/mappers/public-expense.mapper';
import { listConnectedAccounts } from '../public-api/public-read.views';
import { createMcpServer, type McpServerContext } from './mcp-server.factory';
import { MCP_DELETES_PER_WINDOW, MCP_MAX_ROWS, MCP_TOOL_NAMES, MCP_WRITES_PER_WINDOW } from './mcp-tools';

jest.mock('../public-api/public-expenses.query', () => ({
  listPublicExpenses: jest.fn(),
  getPublicExpense: jest.fn(),
}));
jest.mock('../public-api/public-incomes.query', () => ({
  listPublicIncomes: jest.fn(),
  getPublicIncome: jest.fn(),
}));
jest.mock('../public-api/mappers/public-expense.mapper', () => ({
  toPublicExpense: jest.fn((row: { id: string; items?: unknown[] }, opts: { encryptionTier: number }) => ({
    id: row.id,
    tier: opts.encryptionTier,
    amount: '1.00',
    currency: 'PLN',
    date: '2026-10-31',
    ...(row.items ? { items: row.items } : {}),
  })),
}));
jest.mock('../public-api/public-read.views', () => ({
  ...jest.requireActual('../public-api/public-read.views'),
  listConnectedAccounts: jest.fn(),
}));

const RESOURCE = 'https://api.example.test/mcp';
const BEARER = 'aba_at_secret-token-value';
const ACC2 = '00000000-0000-4000-8000-0000000000a2';
const ACC9 = '00000000-0000-4000-8000-0000000000a9';
const ACC_ENC = '00000000-0000-4000-8000-0000000000ae';
const EXP_ID = '00000000-0000-4000-8000-000000000e01';

function authorized(over: { accountId?: string; encryptionTier?: number } = {}) {
  return {
    user: { id: 'user-1', email: 'u@example.com', name: 'U', currencyCode: 'PLN' },
    oauth: {
      clientDbId: 'c-1',
      clientName: 'Claude',
      grantId: 'grant-1',
      scopes: ['expenses:read', 'incomes:read'],
      grantAccountIds: ['acc-1'],
      encryptionTier: over.encryptionTier ?? 0,
    },
    accountId: over.accountId ?? 'acc-1',
    accountRole: 'owner',
    monthAnchorDay: null,
    rateLimit: { limit: 120, remaining: 100 },
  };
}

describe('MCP tools', () => {
  let client: Client;
  let authorize: jest.Mock;
  let analytics: { summary: jest.Mock; byCategory: jest.Mock; monthly: jest.Mock };
  let budgets: { findAll: jest.Mock; getAccountAnchorDay: jest.Mock; getProgress: jest.Mock };
  let prisma: { category: { findMany: jest.Mock }; account: { findUnique: jest.Mock } };
  let priceHistory: { listProducts: jest.Mock; getProductDetail: jest.Mock };
  let debts: { getDebtSummary: jest.Mock };
  let expenseWriter: { create: jest.Mock; update: jest.Mock; remove: jest.Mock };
  let incomeWriter: { create: jest.Mock; update: jest.Mock; remove: jest.Mock };
  let writeHits: Map<string, number>;
  let cache: { incrementWindowWithTtl: jest.Mock };
  let shopping: { addItem: jest.Mock; updateItem: jest.Mock; deleteItem: jest.Mock; resolveOrCreateDefaultForAdd: jest.Mock; createList: jest.Mock };
  let logs: string[];

  beforeEach(async () => {
    jest.clearAllMocks();
    logs = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation((m: unknown) => void logs.push(String(m)));
    jest.spyOn(Logger.prototype, 'warn').mockImplementation((m: unknown) => void logs.push(String(m)));
    authorize = jest.fn(async () => authorized());
    analytics = {
      summary: jest.fn(async () => ({ currency: 'PLN', total_expenses: '10.00' })),
      byCategory: jest.fn(async () => ({ currency: 'PLN', data: [] })),
      monthly: jest.fn(async () => ({ currency: 'PLN', data: [] })),
    };
    budgets = { findAll: jest.fn(async () => []), getAccountAnchorDay: jest.fn(async () => 1), getProgress: jest.fn() };
    prisma = {
      category: { findMany: jest.fn(async () => []) },
      account: { findUnique: jest.fn(async () => ({ archivedAt: null, tripStatus: null })) },
    };
    priceHistory = { listProducts: jest.fn(async () => []), getProductDetail: jest.fn() };
    debts = { getDebtSummary: jest.fn(async () => ({ lent: [], borrowed: [], totals: {} })) };
    expenseWriter = { create: jest.fn(async () => ({ id: EXP_ID, isNew: true })), update: jest.fn(async () => ({ id: EXP_ID })), remove: jest.fn(async () => undefined) };
    incomeWriter = { create: jest.fn(), update: jest.fn(), remove: jest.fn(async () => undefined) };
    writeHits = new Map();
    cache = {
      incrementWindowWithTtl: jest.fn(async (key: string) => {
        writeHits.set(key, (writeHits.get(key) ?? 0) + 1);
        return { hits: writeHits.get(key)!, ttlMs: 300_000 };
      }),
    };
    shopping = {
      addItem: jest.fn(async () => ({})),
      updateItem: jest.fn(async () => ({ id: 'it-1', rawLabel: 'Mleko', quantity: 2, unitPrice: null, note: null, isChecked: true })),
      deleteItem: jest.fn(async () => undefined),
      resolveOrCreateDefaultForAdd: jest.fn(async () => ({ id: 'list-default' })),
      createList: jest.fn(async () => ({ id: 'list-new' })),
    };
    const ctx: McpServerContext = {
      bearer: BEARER,
      resource: RESOURCE,
      authorizer: { authorize } as never,
      prisma: prisma as never,
      budgets: budgets as never,
      analytics: analytics as never,
      priceHistory: priceHistory as never,
      debts: debts as never,
      expenseWriter: expenseWriter as never,
      incomeWriter: incomeWriter as never,
      shopping: shopping as never,
      shoppingPhotos: { set: jest.fn(), remove: jest.fn() } as never,
      cache: cache as never,
    };
    const server = createMcpServer(ctx);
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    client = new Client({ name: 'spec', version: '1.0.0' });
    await client.connect(clientSide);
  });

  afterEach(async () => {
    await client.close();
    jest.restoreAllMocks();
  });

  const call = (name: string, args: Record<string, unknown> = {}) => client.callTool({ name, arguments: args }) as Promise<any>;
  const text = (r: any) => (r.content as Array<{ text: string }>).map((c) => c.text).join('\n');

  it('tools/list returns exactly the read and write tools, each annotated by its effect', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      [
        'get_budget',
        'get_expense',
        'get_income',
        'get_spending_summary',
        'list_accounts',
        'list_budgets',
        'list_categories',
        'list_expenses',
        'list_incomes',
        'search_receipt_items',
        'list_products',
        'get_product_price_history',
        'list_tags',
        'list_projects',
        'get_debt_summary',
        'list_shopping_lists',
        'get_shopping_list',
        'list_savings_goals',
        'create_expense',
        'update_expense',
        'delete_expense',
        'create_income',
        'update_income',
        'delete_income',
        'create_shopping_list',
        'add_shopping_items',
        'update_shopping_item',
        'remove_shopping_item',
      ].sort(),
    );
    expect([...MCP_TOOL_NAMES].sort()).toEqual(tools.map((t) => t.name).sort());
    const writes = ['create_expense', 'update_expense', 'create_income', 'update_income', 'create_shopping_list', 'add_shopping_items', 'update_shopping_item'];
    const deletes = ['delete_expense', 'delete_income', 'remove_shopping_item'];
    for (const t of tools) {
      const isWrite = writes.includes(t.name) || deletes.includes(t.name);
      expect(t.annotations?.readOnlyHint).toBe(!isWrite);
      // An update overwrites with no revision trail: destructive like a delete; a create is not.
      expect(t.annotations?.destructiveHint).toBe(isWrite && !['create_expense', 'create_income', 'create_shopping_list', 'add_shopping_items'].includes(t.name));
      if (isWrite) expect(t.description).toMatch(/go-ahead/);
      else expect(t.description).toMatch(/read-only/i);
    }
    for (const n of ['create_expense', 'create_income', 'create_shopping_list', 'add_shopping_items']) {
      expect(tools.find((t) => t.name === n)!.annotations?.idempotentHint).toBe(false);
    }
    const accountCurrency = ['list_expenses', 'get_expense', 'list_incomes', 'get_income', 'list_categories', 'list_budgets', 'get_budget', 'get_spending_summary'];
    for (const t of tools.filter((x) => accountCurrency.includes(x.name))) expect(t.description).toMatch(/account's currency/);
    for (const t of tools.filter((x) => ['list_expenses', 'list_incomes', 'search_receipt_items'].includes(x.name))) {
      expect(t.description).toMatch(/next_cursor/);
      expect(t.description).toMatch(/200/);
    }
  });

  it('no receipt-image or budget-write tool exists; only shopping items take a photo address', async () => {
    const { tools } = await client.listTools();
    for (const t of tools) {
      expect(t.name).not.toMatch(/image|photo|download/i);
      if (!['add_shopping_items', 'update_shopping_item'].includes(t.name)) expect(JSON.stringify(t.inputSchema)).not.toMatch(/image|photo/i);
    }
    expect(tools.some((t) => /^(create|update|delete)_budget/.test(t.name))).toBe(false);
  });

  it.each([
    ['create_expense', { amount: '1.00', date: '2026-12-01' }, ['expenses:write']],
    ['update_expense', { id: EXP_ID, amount: '2.00' }, ['expenses:write']],
    ['delete_expense', { id: EXP_ID }, ['expenses:write']],
    ['create_income', { amount: '1.00', date: '2026-12-01' }, ['incomes:write']],
    ['delete_income', { id: EXP_ID }, ['incomes:write']],
    ['create_shopping_list', { name: 'Dom' }, ['shopping:write']],
    ['add_shopping_items', { items: [{ label: 'Mleko' }] }, ['shopping:write']],
    ['update_shopping_item', { item_id: EXP_ID, checked: true }, ['shopping:write']],
    ['remove_shopping_item', { item_id: EXP_ID }, ['shopping:write']],
  ])('%s requires %j, and without it nothing is written', async (name, args, scopes) => {
    authorize.mockRejectedValueOnce(new PublicApiError(403, 'insufficient_scope', 'missing', { required: scopes as string[] }));
    const r = await call(name as string, { account_id: ACC2, ...(args as object) });
    expect(authorize).toHaveBeenCalledWith(BEARER, expect.objectContaining({ requiredScopes: scopes, accountId: ACC2, resource: RESOURCE }));
    expect(text(r)).toMatch(/^insufficient_scope: /);
    for (const m of [expenseWriter.create, expenseWriter.update, expenseWriter.remove, incomeWriter.create, incomeWriter.remove, shopping.createList, shopping.addItem, shopping.updateItem, shopping.deleteItem]) {
      expect(m).not.toHaveBeenCalled();
    }
  });

  it('create_expense validates with the REST DTO, writes through the adapter with the grant context and a generated key, and answers the row', async () => {
    (getPublicExpense as jest.Mock).mockResolvedValue({ id: EXP_ID });
    const r = await call('create_expense', { amount: '12.50', date: '2026-12-01', description: 'Obiad' });
    expect(r.isError).toBeFalsy();
    const [ctx, key, body] = expenseWriter.create.mock.calls[0];
    expect(ctx).toEqual({ accountId: 'acc-1', userId: 'user-1', clientDbId: 'c-1' });
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).toMatchObject({ amount: '12.50', date: '2026-12-01', description: 'Obiad' });
    expect(r.structuredContent.id).toBe(EXP_ID);
    expect(text(r)).toMatch(/^Added: expense /);
  });

  it('advertises the merchant length the REST DTO accepts', async () => {
    const { tools } = await client.listTools();
    const schema = (name: string) => JSON.stringify((tools.find((t) => t.name === name)!.inputSchema.properties as any).merchant);
    for (const name of ['create_expense', 'update_expense']) expect(schema(name)).toContain('"maxLength":120');
  });

  it('create_expense: an idempotency_key is passed through and a repeat says so', async () => {
    (getPublicExpense as jest.Mock).mockResolvedValue({ id: EXP_ID });
    expenseWriter.create.mockResolvedValueOnce({ id: EXP_ID, isNew: false });
    const key = '00000000-0000-4000-8000-00000000abcd';
    const r = await call('create_expense', { amount: '1.00', date: '2026-12-01', idempotency_key: key });
    expect(expenseWriter.create.mock.calls[0][1]).toBe(key);
    expect(text(r)).toMatch(/^Already added/);
  });

  it('create_expense refuses what the REST DTO refuses (three decimals) as validation_failed, before writing', async () => {
    const r = await call('create_expense', { amount: '1.005', date: '2026-12-01' });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^validation_failed: .*amount/);
    expect(expenseWriter.create).not.toHaveBeenCalled();
  });

  it('update_expense with no field to change is refused', async () => {
    const r = await call('update_expense', { id: EXP_ID });
    expect(text(r)).toMatch(/^validation_failed: /);
    expect(expenseWriter.update).not.toHaveBeenCalled();
  });

  it('every write tool refuses a tier-1 account as account_encrypted, before writing', async () => {
    authorize.mockResolvedValue(authorized({ accountId: ACC_ENC, encryptionTier: 1 }));
    for (const [name, args] of [
      ['create_expense', { amount: '1.00', date: '2026-12-01' }],
      ['delete_income', { id: EXP_ID }],
      ['add_shopping_items', { items: [{ label: 'Mleko' }] }],
    ] as const) {
      const r = await call(name, { account_id: ACC_ENC, ...args });
      expect(text(r)).toMatch(/^account_encrypted: /);
    }
    expect(expenseWriter.create).not.toHaveBeenCalled();
    expect(incomeWriter.remove).not.toHaveBeenCalled();
    expect(shopping.addItem).not.toHaveBeenCalled();
  });

  it.each([
    ['an archived account', { archivedAt: new Date(), tripStatus: null }, /^forbidden: This account is archived/],
    ['an archived trip', { archivedAt: null, tripStatus: 'archived' }, /^trip_archived: /],
  ])('every write tool refuses %s, before writing; reads still work', async (_what, account, expected) => {
    prisma.account.findUnique.mockResolvedValue(account);
    for (const [name, args] of [
      ['create_expense', { amount: '1.00', date: '2026-12-01' }],
      ['delete_income', { id: EXP_ID }],
      ['add_shopping_items', { items: [{ label: 'Mleko' }] }],
    ] as const) {
      expect(text(await call(name, args))).toMatch(expected);
    }
    expect(expenseWriter.create).not.toHaveBeenCalled();
    expect(incomeWriter.remove).not.toHaveBeenCalled();
    expect(shopping.addItem).not.toHaveBeenCalled();
    (listPublicExpenses as jest.Mock).mockResolvedValue({ rows: [], nextCursor: null, hasMore: false });
    expect((await call('list_expenses', {})).isError).toBeFalsy();
  });

  it('add_shopping_items without list_id adds to the default list as the grantor, one fresh clientId per item', async () => {
    (prisma as any).shoppingList = { findFirst: jest.fn(async () => ({ id: 'list-default', name: 'Dom', isDefault: true, isArchived: false, budgetCap: null })) };
    (prisma as any).shoppingListItem = { findMany: jest.fn(async () => []) };
    const r = await call('add_shopping_items', { items: [{ label: 'Mleko', quantity: 2 }, { label: 'Chleb' }] });
    expect(shopping.resolveOrCreateDefaultForAdd).toHaveBeenCalledWith('acc-1', 'user-1');
    expect(shopping.addItem).toHaveBeenCalledTimes(2);
    const [acc, user, list, dto] = shopping.addItem.mock.calls[0];
    expect([acc, user, list]).toEqual(['acc-1', 'user-1', 'list-default']);
    expect(dto).toMatchObject({ rawLabel: 'Mleko', quantity: 2 });
    expect(dto.clientId).not.toBe(shopping.addItem.mock.calls[1][3].clientId);
    expect(text(r)).toMatch(/^Added 2 items to Dom\.\n/);
  });

  it("a shopping item of another account (service NotFound) is not_found, not internal_error", async () => {
    const { NotFoundException } = jest.requireActual('@nestjs/common');
    shopping.deleteItem.mockRejectedValueOnce(new NotFoundException('Item not found'));
    const r = await call('remove_shopping_item', { item_id: EXP_ID });
    expect(text(r)).toMatch(/^not_found: /);
  });

  it('changes have their own per-grant budget, deletions a tighter one; read tools never touch it', async () => {
    (getPublicExpense as jest.Mock).mockResolvedValue({ id: EXP_ID });
    await call('list_tags');
    expect(cache.incrementWindowWithTtl).not.toHaveBeenCalled();
    writeHits.set('mcp:d:grant-1', MCP_DELETES_PER_WINDOW);
    const r = await call('delete_expense', { id: EXP_ID });
    expect(text(r)).toMatch(/^rate_limited: Too many deletions on this connection.*Retry in 300 seconds/);
    expect(expenseWriter.remove).not.toHaveBeenCalled();
    // A create still fits the general budget.
    const ok = await call('create_expense', { amount: '1.00', date: '2026-12-01' });
    expect(ok.isError).toBeFalsy();
    writeHits.set('mcp:w:grant-1', MCP_WRITES_PER_WINDOW);
    expect(text(await call('create_expense', { amount: '1.00', date: '2026-12-01' }))).toMatch(/^rate_limited: Too many changes/);
  });

  it('a Redis failure refuses the change (fails closed)', async () => {
    cache.incrementWindowWithTtl.mockRejectedValueOnce(new Error('redis down'));
    const r = await call('remove_shopping_item', { item_id: EXP_ID });
    expect(text(r)).toMatch(/^unavailable: /);
    expect(shopping.deleteItem).not.toHaveBeenCalled();
  });

  it('add_shopping_items with an idempotency_key derives the same clientIds on a retry', async () => {
    (prisma as any).shoppingList = { findFirst: jest.fn(async () => ({ id: 'list-default', name: 'Dom', isDefault: true, isArchived: false, budgetCap: null })) };
    (prisma as any).shoppingListItem = { findMany: jest.fn(async () => []) };
    const args = { idempotency_key: '00000000-0000-4000-8000-00000000abcd', items: [{ label: 'Mleko' }, { label: 'Chleb' }] };
    await call('add_shopping_items', args);
    await call('add_shopping_items', args);
    const ids = shopping.addItem.mock.calls.map((c) => c[3].clientId);
    expect(ids[0]).toBe(ids[2]);
    expect(ids[1]).toBe(ids[3]);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('the text answer carries the same data as structuredContent, for a client that shows the model only text', async () => {
    (prisma as any).shoppingList = { findFirst: jest.fn(async () => ({ id: 'list-new', name: 'Dom', isDefault: false, isArchived: false, budgetCap: null })) };
    (prisma as any).shoppingListItem = { findMany: jest.fn(async () => []) };
    (listConnectedAccounts as jest.Mock).mockResolvedValue({ data: [{ id: 'acc-1', name: 'Home' }, { id: 'acc-2', name: 'Trip' }] });
    for (const [name, args] of [['list_accounts', {}], ['create_shopping_list', { name: 'Dom' }]] as const) {
      const r = await call(name, args);
      expect(r.isError).toBeFalsy();
      const body = text(r);
      expect(JSON.parse(body.slice(body.indexOf('\n\n') + 2))).toEqual(r.structuredContent);
    }
  });

  it('create_shopping_list creates it as the grantor and answers its id; a link that is not http is refused', async () => {
    (prisma as any).shoppingList = { findFirst: jest.fn(async () => ({ id: 'list-new', name: 'Urodziny', isDefault: false, isArchived: false, budgetCap: null })) };
    (prisma as any).shoppingListItem = { findMany: jest.fn(async () => []) };
    const r = await call('create_shopping_list', { name: '  Urodziny ' });
    expect(shopping.createList).toHaveBeenCalledWith('acc-1', 'user-1', { clientId: expect.any(String), name: 'Urodziny' });
    expect(r.structuredContent).toMatchObject({ id: 'list-new', name: 'Urodziny', items: [] });

    // The app's own API refuses the last two, so the phone could never sync such an item.
    for (const link of ['javascript:alert(1)', 'http://nas/x', 'https://a<b.pl']) {
      expect((await call('add_shopping_items', { items: [{ label: 'x', link }] })).isError).toBe(true);
    }
    expect(shopping.addItem).not.toHaveBeenCalled();
  });

  it('update_shopping_item maps the fields and answers the item', async () => {
    const r = await call('update_shopping_item', { item_id: EXP_ID, checked: true, unit_price: null });
    expect(shopping.updateItem).toHaveBeenCalledWith('acc-1', EXP_ID, { isChecked: true, rawLabel: undefined, quantity: undefined, unitPrice: null, note: undefined, linkUrl: undefined });
    expect(r.structuredContent).toMatchObject({ id: 'it-1', checked: true });
  });

  it.each([
    ['search_receipt_items', { search: 'mleko' }, ['expenses:read']],
    ['list_products', {}, ['expenses:read']],
    ['get_product_price_history', { product: 'mleko' }, ['expenses:read']],
    ['list_tags', {}, ['expenses:read']],
    ['list_projects', {}, ['expenses:read']],
    ['get_debt_summary', {}, ['debts:read']],
    ['list_shopping_lists', {}, ['shopping:read']],
    ['get_shopping_list', {}, ['shopping:read']],
    ['list_savings_goals', {}, ['goals:read']],
  ])('%s requires %j on the MCP resource for the addressed account', async (name, args, scopes) => {
    authorize.mockRejectedValueOnce(
      new PublicApiError(403, 'insufficient_scope', 'missing', { required: scopes as string[] }),
    );
    const r = await call(name as string, { account_id: ACC2, ...(args as object) });
    expect(authorize).toHaveBeenCalledWith(
      BEARER,
      expect.objectContaining({ requiredScopes: scopes, resource: RESOURCE, accountId: ACC2, connectionLevel: false }),
    );
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^insufficient_scope: .*reconnect/);
  });

  it('item and price tools are refused for a tier-1 account, never answered empty', async () => {
    authorize.mockResolvedValue(authorized({ accountId: ACC_ENC, encryptionTier: 1 }));
    for (const [name, args] of [
      ['search_receipt_items', { search: 'mleko' }],
      ['list_products', {}],
      ['get_product_price_history', { product: 'mleko' }],
    ] as const) {
      const r = await call(name, { account_id: ACC_ENC, ...args });
      expect(r.isError).toBe(true);
      expect(text(r)).toMatch(/^account_encrypted: /);
    }
    expect(priceHistory.listProducts).not.toHaveBeenCalled();
    expect(priceHistory.getProductDetail).not.toHaveBeenCalled();
  });

  it('get_debt_summary passes the account and states remaining totals per currency', async () => {
    debts.getDebtSummary.mockResolvedValueOnce({
      lent: [
        { id: 'd1', type: 'lent', contactName: 'Ola', originalAmount: 100, currencyCode: 'PLN', totalRepaid: 40, remainingAmount: 60, status: 'active', dueDate: null, date: new Date('2026-12-01'), description: 'Bilety', repayments: [] },
      ],
      borrowed: [
        { id: 'd2', type: 'borrowed', contactName: 'Jan', originalAmount: 20, currencyCode: 'EUR', totalRepaid: 0, remainingAmount: 20, status: 'overdue', dueDate: new Date('2026-12-10'), date: new Date('2026-11-01'), description: null, repayments: [] },
      ],
      totals: {},
    });
    const r = await call('get_debt_summary', { account_id: ACC2 });
    expect(debts.getDebtSummary).toHaveBeenCalledWith('acc-1');
    expect(r.structuredContent.totals).toEqual([
      { currency: 'PLN', lent_remaining: '60.00', borrowed_remaining: '0.00' },
      { currency: 'EUR', lent_remaining: '0.00', borrowed_remaining: '20.00' },
    ]);
    expect(r.structuredContent.data.map((d: { contact_name: string }) => d.contact_name)).toEqual(['Ola', 'Jan']);
  });

  it('list_expenses authorizes on the MCP resource for the addressed account and maps through toPublicExpense with its encryptionTier', async () => {
    authorize.mockResolvedValue(authorized({ accountId: ACC2, encryptionTier: 1 }));
    (listPublicExpenses as jest.Mock).mockResolvedValue({ rows: [{ id: 'e-1' }, { id: 'e-2' }], nextCursor: 'CUR', hasMore: true });

    const r = await call('list_expenses', { account_id: ACC2, from: '2026-10-01', to: '2026-10-31', min_amount: 5, max_amount: 20.5 });

    expect(authorize).toHaveBeenCalledWith(BEARER, {
      requiredScopes: ['expenses:read'],
      tokenOnly: false,
      connectionLevel: false,
      accountId: ACC2,
      resource: RESOURCE,
    });
    expect(listPublicExpenses).toHaveBeenCalledWith(prisma, ACC2, {
      date_from: '2026-10-01',
      date_to: '2026-10-31',
      category_id: undefined,
      search: undefined,
      min_amount: '5',
      max_amount: '20.5',
      limit: 50,
      cursor: undefined,
    });
    expect(toPublicExpense).toHaveBeenCalledWith({ id: 'e-1' }, { encryptionTier: 1, includeItems: false });
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent).toEqual({ data: [expect.objectContaining({ id: 'e-1', tier: 1 }), expect.objectContaining({ id: 'e-2', tier: 1 })], next_cursor: 'CUR', has_more: true });
    expect(text(r)).toContain('CUR');
  });

  it('limit above 200 is clamped', async () => {
    (listPublicExpenses as jest.Mock).mockResolvedValue({ rows: [], nextCursor: null, hasMore: false });
    await call('list_expenses', { limit: 5000 });
    expect(MCP_MAX_ROWS).toBe(200);
    expect((listPublicExpenses as jest.Mock).mock.calls[0][2].limit).toBe(200);
  });

  it('a tier-1 search is refused as account_encrypted naming the account, not answered with an empty list', async () => {
    authorize.mockResolvedValue(authorized({ accountId: ACC9, encryptionTier: 1 }));
    const r = await call('list_expenses', { account_id: ACC9, search: 'coffee' });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^account_encrypted: /);
    expect(text(r)).toContain(ACC9);
    expect(listPublicExpenses).not.toHaveBeenCalled();
  });

  it('account_required becomes a tool error mentioning list_accounts', async () => {
    authorize.mockRejectedValue(new PublicApiError(400, 'account_required', 'This connection covers several accounts. Send the X-Account-Id header.'));
    const r = await call('list_expenses', {});
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^account_required: /);
    expect(text(r)).toContain('list_accounts');
    expect(text(r)).toContain('account_id');
    expect(text(r)).not.toContain('X-Account-Id');
  });

  it('account_encrypted becomes a tool error naming the account', async () => {
    authorize.mockRejectedValue(new PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted and cannot be used through the API.'));
    const r = await call('get_expense', { account_id: ACC_ENC, id: EXP_ID });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^account_encrypted: /);
    expect(text(r)).toContain(ACC_ENC);
    expect(getPublicExpense).not.toHaveBeenCalled();
  });

  it('rate_limited carries retry seconds', async () => {
    const err = new PublicApiError(429, 'rate_limited', 'Too many requests.');
    err.retryAfterSec = 37;
    authorize.mockRejectedValue(err);
    const r = await call('list_incomes', {});
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^rate_limited: /);
    expect(text(r)).toContain('37 seconds');
    expect(listPublicIncomes).not.toHaveBeenCalled();
  });

  it('list_accounts is token-only and connection-level, and returns listConnectedAccounts as is', async () => {
    const body = { data: [{ id: 'acc-1', name: 'Home', type: 'personal', base_currency: 'PLN', access: 'read', active: true, reason: null }] };
    (listConnectedAccounts as jest.Mock).mockResolvedValue(body);
    const r = await call('list_accounts', { account_id: 'ignored' });
    expect(authorize).toHaveBeenCalledWith(BEARER, {
      requiredScopes: [],
      tokenOnly: true,
      connectionLevel: true,
      accountId: null,
      resource: RESOURCE,
    });
    expect(listConnectedAccounts).toHaveBeenCalledWith(prisma, 'grant-1', 'user-1', ['expenses:read', 'incomes:read']);
    expect(r.structuredContent).toEqual(body);
  });

  it('get_spending_summary routes group_by to the analytics service with the account tier', async () => {
    authorize.mockResolvedValue(authorized({ accountId: 'acc-1', encryptionTier: 1 }));
    await call('get_spending_summary', { from: '2026-10-01', to: '2026-10-31', group_by: 'total' });
    expect(analytics.summary).toHaveBeenCalledWith('acc-1', 'user-1', { from: '2026-10-01', to: '2026-10-31' }, 1);
    await call('get_spending_summary', { from: '2026-10-01', to: '2026-10-31', group_by: 'category' });
    expect(analytics.byCategory).toHaveBeenCalledWith('acc-1', 'user-1', { from: '2026-10-01', to: '2026-10-31', type: 'expense' }, 1);
    await call('get_spending_summary', { from: '2026-01-01', to: '2026-10-31', group_by: 'month' });
    expect(analytics.monthly).toHaveBeenCalledWith('acc-1', 'user-1', { from: '2026-01-01', to: '2026-10-31' }, 1);
    expect(authorize).toHaveBeenLastCalledWith(BEARER, expect.objectContaining({ requiredScopes: ['analytics:read'] }));
  });

  it('get_expense caps line items at 200, flags the cut and says so', async () => {
    (getPublicExpense as jest.Mock).mockResolvedValue({ id: EXP_ID, items: Array.from({ length: 450 }, (_, i) => ({ n: i })) });
    const r = await call('get_expense', { id: EXP_ID });
    expect(r.isError).toBeFalsy();
    expect(r.structuredContent.items).toHaveLength(200);
    expect(r.structuredContent.items_truncated).toBe(true);
    expect(r.structuredContent.items_total).toBe(450);
    expect(text(r)).toContain('Showing 200 of 450 line items');

    (getPublicExpense as jest.Mock).mockResolvedValue({ id: EXP_ID, items: [{ n: 1 }] });
    const small = await call('get_expense', { id: EXP_ID });
    expect(small.structuredContent.items).toHaveLength(1);
    expect(small.structuredContent).not.toHaveProperty('items_truncated');
  });

  it('a non-UUID id or an account_id with a comma is a validation error before any authorization', async () => {
    const badId = await call('get_expense', { id: 'not-an-id' });
    expect(badId.isError).toBe(true);
    expect(text(badId)).toMatch(/UUID/);
    const comma = await call('list_expenses', { account_id: `${ACC2},${ACC9}` });
    expect(comma.isError).toBe(true);
    expect(text(comma)).toContain('account_id');
    expect(text(comma)).not.toContain('X-Account-Id');
    expect(authorize).not.toHaveBeenCalled();
  });

  it('a REST message naming X-Account-Id is reworded to account_id', async () => {
    authorize.mockRejectedValue(
      new PublicApiError(400, 'validation_failed', 'The request is invalid.', { fields: { 'X-Account-Id': ['X-Account-Id must be sent at most once'] } }),
    );
    const r = await call('list_expenses', {});
    expect(text(r)).not.toContain('X-Account-Id');
    expect(text(r)).toContain('account_id');
  });

  it('caps a non-paginated list at 200 rows and says so', async () => {
    prisma.category.findMany.mockResolvedValue(
      Array.from({ length: 250 }, (_, i) => ({ id: `c-${i}`, name: `C${i}`, parentId: null, icon: null, color: null, type: 'expense' })),
    );
    const r = await call('list_categories', {});
    expect(r.structuredContent.data).toHaveLength(200);
    expect(text(r)).toContain('200 of 250');
  });

  it('an unexpected failure is internal_error without its message, and logs carry only tool, outcome and ms', async () => {
    (listPublicExpenses as jest.Mock).mockRejectedValue(new Error('Biedronka 12.50 leaked from a row'));
    const r = await call('list_expenses', {});
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^internal_error: /);
    expect(text(r)).not.toContain('Biedronka');
    const all = logs.join('\n');
    expect(all).toMatch(/tool=list_expenses outcome=internal_error ms=\d+ err=Error$/m);
    expect(all).not.toContain('Biedronka');
    expect(all).not.toContain(BEARER);
  });

  it('internal_error logs the error class name only (a TypeError, a custom name, a non-Error)', async () => {
    class PrismaClientKnownRequestError extends Error {
      constructor(m: string) {
        super(m);
        this.name = 'PrismaClientKnownRequestError';
      }
    }
    (listPublicExpenses as jest.Mock).mockRejectedValueOnce(new PrismaClientKnownRequestError('amount 99.99 for Lidl'));
    await call('list_expenses', {});
    (listPublicExpenses as jest.Mock).mockRejectedValueOnce(new TypeError('x of undefined'));
    await call('list_expenses', {});
    const weird = new Error('m');
    weird.name = 'Biedronka 12.50 <script>';
    (listPublicExpenses as jest.Mock).mockRejectedValueOnce(weird);
    await call('list_expenses', {});
    (listPublicExpenses as jest.Mock).mockRejectedValueOnce('a string with Żabka 3.20');
    await call('list_expenses', {});
    const all = logs.join('\n');
    expect(all).toContain('outcome=internal_error');
    expect(all).toMatch(/err=PrismaClientKnownRequestError/);
    expect(all).toMatch(/err=TypeError/);
    expect(all).toMatch(/err=Error/);
    expect(all).toMatch(/err=non-error/);
    for (const leak of ['Lidl', '99.99', 'undefined', 'Biedronka', 'Żabka']) expect(all).not.toContain(leak);
  });

  it('logs a successful call as outcome=ok', async () => {
    (listPublicExpenses as jest.Mock).mockResolvedValue({ rows: [], nextCursor: null, hasMore: false });
    await call('list_expenses', {});
    expect(logs.join('\n')).toMatch(/tool=list_expenses outcome=ok ms=\d+$/m);
  });
});
