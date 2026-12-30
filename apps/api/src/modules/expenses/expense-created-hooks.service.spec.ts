import { ExpenseCreatedHooksService } from './expense-created-hooks.service';

// ---------------------------------------------------------------------------
// reconcileNotificationStub (Tier 1 Case A)
// ---------------------------------------------------------------------------

function makeReconcileHooksService(overrides: {
  newExpense?: Record<string, any>;
  stubs?: Array<{ id: string; merchant: string | null; description: string | null }>;
} = {}) {
  const newExpense = overrides.newExpense ?? {
    id: 'e-new',
    amount: 15,
    currencyCode: 'PLN',
    date: new Date('2026-06-15'),
    merchant: 'Żabka',
    description: 'Żabka',
    source: 'manual',
  };
  const stubs = overrides.stubs ?? [
    { id: 'stub-1', merchant: 'Żabka', description: 'Żabka' },
  ];

  const stubUpdateMock = jest.fn().mockResolvedValue({});
  const prisma: any = {
    expense: {
      // findFirst for reconcileNotificationStub lookup
      findFirst: jest.fn().mockResolvedValue(newExpense),
      // findMany for the stub candidate query
      findMany: jest.fn().mockResolvedValue(stubs),
      // update for stub soft-delete
      update: stubUpdateMock,
    },
  };
  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const anomalyService: any = {
    checkExpense: jest.fn().mockResolvedValue(undefined),
    dismissForExpense: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ExpenseCreatedHooksService(prisma, anomalyService, cacheService);
  return { service, prisma, cacheService, anomalyService, stubUpdateMock };
}

describe('reconcileNotificationStub (Tier 1 Case A)', () => {
  it('soft-deletes a matching notification stub when a richer (manual) expense is created', async () => {
    const { service, prisma, stubUpdateMock } = makeReconcileHooksService();
    // Call the private method directly via casting.
    await (service as any).reconcileNotificationStub('acc-1', 'e-new');
    // Should have queried stubs scoped to source:'notification'
    const where = (prisma.expense.findMany as jest.Mock).mock.calls[0][0].where;
    expect(where.source).toBe('notification');
    expect(where.accountId).toBe('acc-1');
    // Should have soft-deleted the stub.
    expect(stubUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'stub-1' },
        data: expect.objectContaining({ isDeleted: true }),
      }),
    );
  });

  it('MUST-NOT-DEDUP: two identical manual expenses (same amount/currency/date/merchant) both survive — no notification stub to delete', async () => {
    // The stubs query is scoped to source:'notification', so the first manual expense
    // is never a candidate. Pass empty stubs array.
    const { service, stubUpdateMock } = makeReconcileHooksService({ stubs: [] });
    await (service as any).reconcileNotificationStub('acc-1', 'e-new');
    expect(stubUpdateMock).not.toHaveBeenCalled();
  });

  it('does nothing when the new expense has no merchant or description', async () => {
    const { service, stubUpdateMock } = makeReconcileHooksService({
      newExpense: { id: 'e-new', amount: 15, currencyCode: 'PLN', date: new Date('2026-06-15'), merchant: null, description: null },
    });
    await (service as any).reconcileNotificationStub('acc-1', 'e-new');
    expect(stubUpdateMock).not.toHaveBeenCalled();
  });

  it('does nothing when no stub payee matches', async () => {
    const { service, stubUpdateMock } = makeReconcileHooksService({
      stubs: [{ id: 'stub-1', merchant: 'Biedronka', description: 'Biedronka' }],
    });
    await (service as any).reconcileNotificationStub('acc-1', 'e-new');
    expect(stubUpdateMock).not.toHaveBeenCalled();
  });

  it('does not call reconcileNotificationStub via onExpenseCreated when the new expense source is notification', async () => {
    // The guard now lives inside onExpenseCreated itself — exercise the real
    // method rather than replicating the condition in the test.
    const { service } = makeReconcileHooksService();
    const reconcileSpy = jest.spyOn(service as any, 'reconcileNotificationStub');

    await service.onExpenseCreated(
      'acc-1',
      'u1',
      { id: 'e-new', amount: 15, currencyCode: 'PLN', source: 'notification' },
      [],
    );
    // fire-and-forget — allow the microtask to run
    await new Promise((r) => setImmediate(r));

    expect(reconcileSpy).not.toHaveBeenCalled();
  });

  it('does not silently delete the push stub for a receipt scan — it is offered as a merge instead (ABA-625)', async () => {
    const { service, anomalyService } = makeReconcileHooksService();
    const reconcileSpy = jest.spyOn(service as any, 'reconcileNotificationStub');

    await service.onExpenseCreated('acc-1', 'u1', { id: 'e-new', amount: 15, currencyCode: 'PLN', source: 'ocr' }, []);
    await new Promise((r) => setImmediate(r));

    expect(reconcileSpy).not.toHaveBeenCalled();
    expect(anomalyService.checkExpense).toHaveBeenCalledWith('acc-1', 'u1', 'e-new');
  });
});

// ---------------------------------------------------------------------------
// onExpenseCreated — the post-create hook chain itself
// ---------------------------------------------------------------------------

function makeHooksService(overrides: {
  familyFeed?: any;
  communityPrices?: any;
  shieldTracking?: any;
  productRules?: any;
  stubLookupResult?: any;
} = {}) {
  const prisma: any = {
    expense: {
      // No matching row -> reconcileNotificationStub returns early without
      // needing findMany/update mocks. Override via stubLookupResult when a
      // test needs the stub-reconciliation path itself (covered above).
      findFirst: jest.fn().mockResolvedValue(overrides.stubLookupResult ?? null),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const cacheService: any = {
    incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };
  const anomalyService: any = {
    checkExpense: jest.fn().mockResolvedValue(undefined),
    dismissForExpense: jest.fn().mockResolvedValue(undefined),
  };

  const service = new ExpenseCreatedHooksService(
    prisma,
    anomalyService,
    cacheService,
    overrides.familyFeed,
    overrides.communityPrices,
    overrides.shieldTracking,
    overrides.productRules,
  );

  return { service, prisma, cacheService, anomalyService };
}

describe('onExpenseCreated', () => {
  const baseExpense = { id: 'e-1', amount: 15, currencyCode: 'PLN', source: 'manual' };

  it('fires anomalyService.checkExpense for a new expense', async () => {
    const { service, anomalyService } = makeHooksService();

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(anomalyService.checkExpense).toHaveBeenCalledWith('a1', 'u1', 'e-1');
  });

  it('records a family-feed event with the expense amount and currency', async () => {
    const familyFeed: any = { recordEvent: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ familyFeed });

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(familyFeed.recordEvent).toHaveBeenCalledWith('a1', 'u1', 'EXPENSE_ADDED', 'e-1', {
      amount: 15,
      currency: 'PLN',
    });
  });

  it('never throws when familyFeed is not injected (optional dependency)', async () => {
    const { service } = makeHooksService();
    await expect(service.onExpenseCreated('a1', 'u1', baseExpense, [])).resolves.toBeUndefined();
  });

  it('contributes to the community price corpus', async () => {
    const communityPrices: any = { recordContribution: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ communityPrices });

    await service.onExpenseCreated('a1', 'u1', baseExpense, [], { scanAttestation: 'tok' });
    await new Promise((r) => setImmediate(r));

    expect(communityPrices.recordContribution).toHaveBeenCalledWith('a1', 'u1', 'e-1', 'tok');
  });

  it('passes no attestation when the create carried none (so nothing can contribute)', async () => {
    const communityPrices: any = { recordContribution: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ communityPrices });

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(communityPrices.recordContribution).toHaveBeenCalledWith('a1', 'u1', 'e-1', undefined);
  });

  it('fires inflation-shield reconcilePurchase after a new expense', async () => {
    const shieldTracking: any = { reconcilePurchase: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ shieldTracking });

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(shieldTracking.reconcilePurchase).toHaveBeenCalledWith('a1', 'e-1');
  });

  it('invalidates the shield cache for the account', async () => {
    const { service, cacheService } = makeHooksService();

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(cacheService.delByPrefix).toHaveBeenCalledWith('shield:a1:');
  });

  it('teaches a product rule for every learnable item', async () => {
    const productRules: any = { upsertRules: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ productRules });

    await service.onExpenseCreated('a1', 'u1', baseExpense, [
      { ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' },
    ]);
    await new Promise((r) => setImmediate(r));

    expect(productRules.upsertRules).toHaveBeenCalledWith('a1', [
      { ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' },
    ]);
  });

  it('does not call productRules.upsertRules when there are no learnable items', async () => {
    const productRules: any = { upsertRules: jest.fn().mockResolvedValue(undefined) };
    const { service } = makeHooksService({ productRules });

    await service.onExpenseCreated('a1', 'u1', baseExpense, []);
    await new Promise((r) => setImmediate(r));

    expect(productRules.upsertRules).not.toHaveBeenCalled();
  });

  it('never rejects even when productRules.upsertRules rejects', async () => {
    const productRules: any = { upsertRules: jest.fn().mockRejectedValue(new Error('boom')) };
    const { service } = makeHooksService({ productRules });

    let unhandled: unknown;
    const onUnhandledRejection = (reason: unknown) => {
      unhandled = reason;
    };
    process.on('unhandledRejection', onUnhandledRejection);

    try {
      await expect(
        service.onExpenseCreated('a1', 'u1', baseExpense, [{ ruleKey: 'Piwo Żywiec', categoryId: 'c-alc' }]),
      ).resolves.toBeUndefined();

      expect(productRules.upsertRules).toHaveBeenCalled();
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).toBeUndefined();
    } finally {
      process.off('unhandledRejection', onUnhandledRejection);
    }
  });

  it('never rejects even when every optional dependency rejects', async () => {
    const familyFeed: any = { recordEvent: jest.fn().mockRejectedValue(new Error('feed down')) };
    const communityPrices: any = { recordContribution: jest.fn().mockRejectedValue(new Error('cp down')) };
    const shieldTracking: any = { reconcilePurchase: jest.fn().mockRejectedValue(new Error('shield down')) };
    const productRules: any = { upsertRules: jest.fn().mockRejectedValue(new Error('rules down')) };
    const { service, anomalyService } = makeHooksService({
      familyFeed,
      communityPrices,
      shieldTracking,
      productRules,
    });
    anomalyService.checkExpense.mockRejectedValue(new Error('anomaly down'));

    await expect(
      service.onExpenseCreated('a1', 'u1', baseExpense, [{ ruleKey: 'x', categoryId: 'c-1' }]),
    ).resolves.toBeUndefined();
    // Give every fire-and-forget branch a chance to settle (and swallow its error).
    await new Promise((r) => setImmediate(r));
  });
});

// ---------------------------------------------------------------------------
// ABA-431 — a new currency has to reach the wallet
// ---------------------------------------------------------------------------

describe('onExpenseCreated wallet currency registration', () => {
  function makeService() {
    const prisma: any = { expense: { findFirst: jest.fn().mockResolvedValue(null) } };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined) };
    const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined) };
    const ensureCurrencies = jest.fn().mockResolvedValue(undefined);
    const service = new ExpenseCreatedHooksService(
      prisma,
      anomalyService,
      cacheService,
      undefined,
      undefined,
      undefined,
      undefined,
      { ensureCurrencies } as never,
    );
    return { service, ensureCurrencies };
  }

  it('registers the expense currency so the wallet can show a card for it', async () => {
    const { service, ensureCurrencies } = makeService();

    await service.onExpenseCreated(
      'acc-1',
      'user-1',
      { id: 'e-1', amount: 20, currencyCode: 'USD', source: 'manual' },
      [],
    );

    expect(ensureCurrencies).toHaveBeenCalledWith('acc-1', 'user-1', ['USD']);
  });

  it('does not fail the create when registering the currency rejects', async () => {
    const { service, ensureCurrencies } = makeService();
    ensureCurrencies.mockRejectedValue(new Error('db down'));

    await expect(
      service.onExpenseCreated(
        'acc-1',
        'user-1',
        { id: 'e-1', amount: 20, currencyCode: 'USD', source: 'manual' },
        [],
      ),
    ).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// mergeBankCopy — "merge with the bank's record" ticked on the receipt scan
// ---------------------------------------------------------------------------

describe('onExpenseCreated — merge a receipt into the bank copy', () => {
  const flush = () => new Promise((r) => setImmediate(r));

  function make(bankRow: { id: string } | null) {
    const prisma: any = { expense: { findFirst: jest.fn().mockResolvedValue(bankRow), findMany: jest.fn(), update: jest.fn() } };
    const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined) };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined) };
    const crossAccount: any = { mergeExpenses: jest.fn().mockResolvedValue({}) };
    const service = new ExpenseCreatedHooksService(
      prisma, anomalyService, cacheService,
      undefined, undefined, undefined, undefined, undefined, crossAccount,
    );
    return { service, prisma, anomalyService, crossAccount };
  }

  it('keeps the receipt, folds in the bank row, then runs the anomaly check', async () => {
    const { service, prisma, anomalyService, crossAccount } = make({ id: 'bank-srv' });
    await service.onExpenseCreated('acc-1', 'u-1', { id: 'rcpt', amount: 10, currencyCode: 'PLN', source: 'ocr' }, [], {
      mergeWithExpenseId: 'bank-cli',
    });
    await flush();
    const where = prisma.expense.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ accountId: 'acc-1', isDeleted: false, id: { not: 'rcpt' } });
    expect(where.AND).toEqual([
      { OR: [{ id: 'bank-cli' }, { clientId: 'bank-cli' }] },
      {
        OR: [
          { source: { in: ['notification', 'import', 'manual', 'voice', 'telegram', 'whatsapp', 'slack'] } },
          { source: 'ocr', items: { none: { isDeleted: false } } },
        ],
      },
    ]);
    expect(crossAccount.mergeExpenses).toHaveBeenCalledWith('acc-1', 'u-1', { keepId: 'rcpt', mergeId: 'bank-srv' });
    expect(crossAccount.mergeExpenses.mock.invocationCallOrder[0]).toBeLessThan(
      anomalyService.checkExpense.mock.invocationCallOrder[0],
    );
  });

  it('never folds a row that is not mergeable (another receipt or an API row)', async () => {
    const { service, crossAccount } = make(null);
    await service.onExpenseCreated('acc-1', 'u-1', { id: 'rcpt', amount: 10, currencyCode: 'PLN', source: 'ocr' }, [], {
      mergeWithExpenseId: 'other-receipt',
    });
    await flush();
    expect(crossAccount.mergeExpenses).not.toHaveBeenCalled();
  });

  it('ignores the request from anything but a receipt scan', async () => {
    const { service, prisma, crossAccount } = make({ id: 'bank-srv' });
    prisma.expense.findMany.mockResolvedValue([]);
    await service.onExpenseCreated('acc-1', 'u-1', { id: 'm', amount: 10, currencyCode: 'PLN', source: 'manual' }, [], {
      mergeWithExpenseId: 'bank-srv',
    });
    await flush();
    expect(crossAccount.mergeExpenses).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// ABA-660 — a captured payment may be a group cash leg (budget mirror)
// ---------------------------------------------------------------------------

describe('onExpenseCreated budget mirror trigger', () => {
  function makeService() {
    const prisma: any = { expense: { findFirst: jest.fn().mockResolvedValue(null) } };
    const cacheService: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined) };
    const anomalyService: any = { checkExpense: jest.fn().mockResolvedValue(undefined) };
    const afterPersonalWrite = jest.fn();
    const service = new ExpenseCreatedHooksService(
      prisma,
      anomalyService,
      cacheService,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { afterPersonalWrite } as never,
    );
    return { service, afterPersonalWrite, anomalyService };
  }
  const flush = () => new Promise((r) => setImmediate(r));

  it('runs the matcher for the account after the anomaly check', async () => {
    const { service, afterPersonalWrite, anomalyService } = makeService();
    await service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 200, currencyCode: 'PLN', source: 'notification' }, []);
    await flush();
    expect(afterPersonalWrite).toHaveBeenCalledWith('acc-1', 'user-1');
    expect(anomalyService.checkExpense.mock.invocationCallOrder[0]).toBeLessThan(afterPersonalWrite.mock.invocationCallOrder[0]);
  });

  it('never for a share row the mirror wrote itself', async () => {
    const { service, afterPersonalWrite } = makeService();
    await service.onExpenseCreated('acc-1', 'user-1', { id: 'e-1', amount: 50, currencyCode: 'PLN', source: 'group' }, []);
    await flush();
    expect(afterPersonalWrite).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// absorbLatePush — the bank push that arrives after the receipt (ABA-1119)
// ---------------------------------------------------------------------------

describe('onExpenseCreated — a bank push after the purchase was recorded', () => {
  const flush = () => new Promise((r) => setImmediate(r));
  const push = { id: 'push', amount: 361.03, currencyCode: 'PLN', date: new Date('2026-12-30'), merchant: 'Biedronka', description: 'Biedronka' };
  const receipt = { id: 'rcpt', merchant: 'BIEDRONKA', description: 'Biedronka (33 items)', source: 'ocr' };
  const oldPush = { id: 'push-0', merchant: 'Biedronka', description: null, source: 'notification' };

  async function run(rows: any[], opts: { isPrivate?: boolean; mergeFails?: boolean } = {}) {
    const prisma: any = {
      expense: { findFirst: jest.fn().mockResolvedValue(push), findMany: jest.fn().mockResolvedValue(rows), update: jest.fn() },
    };
    const anomaly: any = { checkExpense: jest.fn().mockResolvedValue(undefined) };
    const cache: any = { incr: jest.fn().mockResolvedValue(1), delByPrefix: jest.fn().mockResolvedValue(undefined) };
    const mergeExpenses = opts.mergeFails ? jest.fn().mockRejectedValue(new Error('x')) : jest.fn().mockResolvedValue({});
    const service = new ExpenseCreatedHooksService(
      prisma, anomaly, cache, undefined, undefined, undefined, undefined, undefined, { mergeExpenses } as any,
    );
    await service.onExpenseCreated(
      'acc-1', 'u-1', { id: 'push', amount: 361.03, currencyCode: 'PLN', source: 'notification', isPrivate: opts.isPrivate }, [],
    );
    await flush();
    return { prisma, anomaly, mergeExpenses };
  }

  it('folds the push into the receipt and raises no duplicate alert', async () => {
    const { prisma, anomaly, mergeExpenses } = await run([receipt]);
    expect(prisma.expense.findMany.mock.calls[0][0].where).toMatchObject({ accountId: 'acc-1', amount: 361.03, currencyCode: 'PLN' });
    expect(mergeExpenses).toHaveBeenCalledWith('acc-1', 'u-1', { keepId: 'rcpt', mergeId: 'push' });
    expect(anomaly.checkExpense).not.toHaveBeenCalled();
  });

  it('keeps a second purchase: the only receipt already took a push', async () => {
    const { anomaly, mergeExpenses } = await run([receipt, oldPush]);
    expect(mergeExpenses).not.toHaveBeenCalled();
    expect(anomaly.checkExpense).toHaveBeenCalled();
  });

  it('gives the second push to the second receipt', async () => {
    const { mergeExpenses } = await run([receipt, oldPush, { ...receipt, id: 'rcpt-2' }]);
    expect(mergeExpenses).toHaveBeenCalledWith('acc-1', 'u-1', { keepId: 'rcpt-2', mergeId: 'push' });
  });

  it('only suggests when the shop is named differently', async () => {
    const { anomaly, mergeExpenses } = await run([{ ...receipt, merchant: 'Jeronimo Martins Polska' }]);
    expect(mergeExpenses).not.toHaveBeenCalled();
    expect(anomaly.checkExpense).toHaveBeenCalled();
  });

  it('leaves a private push alone', async () => {
    expect((await run([receipt], { isPrivate: true })).mergeExpenses).not.toHaveBeenCalled();
  });

  it('falls back to the alert when the merge fails', async () => {
    expect((await run([receipt], { mergeFails: true })).anomaly.checkExpense).toHaveBeenCalled();
  });
});
