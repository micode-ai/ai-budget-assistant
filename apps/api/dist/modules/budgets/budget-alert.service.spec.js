"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const budget_alert_service_1 = require("./budget-alert.service");
const prisma_service_1 = require("../../database/prisma.service");
const notifications_service_1 = require("../notifications/notifications.service");
const mockPrisma = {
    category: { findMany: jest.fn() },
    budget: { findMany: jest.fn() },
    expense: { aggregate: jest.fn(), groupBy: jest.fn(), findMany: jest.fn() },
    budgetAlert: {
        findFirst: jest.fn(),
        createMany: jest.fn(),
        update: jest.fn(),
    },
};
const mockNotifications = {
    sendToUser: jest.fn(),
};
const makeBudget = (overrides = {}) => ({
    id: 'budget-1',
    name: 'Monthly',
    userId: 'user-1',
    amount: 200,
    currencyCode: 'PLN',
    period: 'monthly',
    startDate: new Date('2026-07-01'),
    isActive: true,
    isDeleted: false,
    categoryAllocations: [
        {
            categoryId: 'cat-1',
            amount: 100,
            isDeleted: false,
            category: { id: 'cat-1', name: 'Food' },
        },
    ],
    ...overrides,
});
describe('BudgetAlertService — category thresholds', () => {
    let service;
    beforeEach(async () => {
        jest.clearAllMocks();
        mockPrisma.expense.aggregate.mockResolvedValue({ _sum: { amount: 0 } });
        mockPrisma.expense.groupBy.mockResolvedValue([]);
        mockPrisma.expense.findMany.mockResolvedValue([]);
        mockPrisma.category.findMany.mockResolvedValue([]);
        mockPrisma.budgetAlert.createMany.mockResolvedValue({ count: 1 });
        mockPrisma.budgetAlert.update.mockResolvedValue({});
        mockNotifications.sendToUser.mockResolvedValue(true);
        mockPrisma.budgetAlert.findFirst.mockImplementation(async (args) => {
            if (args?.orderBy) {
                return { id: 'alert-id', notificationSent: false };
            }
            return null;
        });
        const module = await testing_1.Test.createTestingModule({
            providers: [
                budget_alert_service_1.BudgetAlertService,
                { provide: prisma_service_1.PrismaService, useValue: mockPrisma },
                { provide: notifications_service_1.NotificationsService, useValue: mockNotifications },
            ],
        }).compile();
        service = module.get(budget_alert_service_1.BudgetAlertService);
    });
    it('fires a PARENT allocation alert when a child spend crosses 80%', async () => {
        mockPrisma.category.findMany.mockResolvedValue([
            { id: 'cat-1', parentId: null, isDeleted: false, name: 'Food', color: null },
            { id: 'cat-child', parentId: 'cat-1', isDeleted: false, name: 'Cafe', color: null },
        ]);
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 85, categoryId: 'cat-child', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const parentCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === 'cat-1');
        expect(parentCalls.map((c) => c[3].thresholdPercentage)).toEqual([50, 80]);
        expect(mockPrisma.budgetAlert.createMany).toHaveBeenCalledWith(expect.objectContaining({
            data: [expect.objectContaining({ categoryId: 'cat-1', thresholdPercentage: 80, currentSpent: 85 })],
        }));
        const where = mockPrisma.expense.findMany.mock.calls[0][0].where;
        expect(where.OR[0]).toEqual({ categoryId: { in: ['cat-1', 'cat-child'] } });
    });
    it('fires no category alert when category spend is 0%', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId);
        expect(categoryCalls).toHaveLength(0);
    });
    it('fires only the 50% alert when category is at 55%', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 55, categoryId: 'cat-1', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === 'cat-1');
        expect(categoryCalls).toHaveLength(1);
        expect(categoryCalls[0][3].thresholdPercentage).toBe(50);
    });
    it('fires 50% and 80% alerts when category is at 85%', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 85, categoryId: 'cat-1', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === 'cat-1');
        expect(categoryCalls).toHaveLength(2);
        const thresholds = categoryCalls.map((c) => c[3].thresholdPercentage).sort((a, b) => a - b);
        expect(thresholds).toEqual([50, 80]);
    });
    it('fires all three alerts (50/80/100) when category is at 105%', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 105, categoryId: 'cat-1', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === 'cat-1');
        expect(categoryCalls).toHaveLength(3);
        const thresholds = categoryCalls.map((c) => c[3].thresholdPercentage).sort((a, b) => a - b);
        expect(thresholds).toEqual([50, 80, 100]);
    });
    it('does not fire again on second run when alert already exists (dedup)', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 60, categoryId: 'cat-1', categorySplits: [] },
        ]);
        mockPrisma.budgetAlert.findFirst.mockResolvedValue({
            id: 'existing',
            notificationSent: true,
        });
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId);
        expect(categoryCalls).toHaveLength(0);
    });
    it('keeps the cheap aggregate — never findMany — when budget has no categoryAllocations', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([
            makeBudget({ categoryAllocations: [] }),
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        expect(mockPrisma.expense.findMany).not.toHaveBeenCalled();
        expect(mockPrisma.expense.aggregate).toHaveBeenCalled();
    });
    it('includes categoryName and categoryId in the notification payload', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 55, categoryId: 'cat-1', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === 'cat-1');
        expect(categoryCalls[0][3].categoryName).toBe('Food');
        expect(categoryCalls[0][3].thresholdPercentage).toBe(50);
    });
    it('overall spend excludes split receivables but still counts a standalone debt', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const where = mockPrisma.expense.findMany.mock.calls[0][0].where;
        expect(where.isSplitReceivable).toBe(false);
        expect(where.isDebt).toBeUndefined();
    });
    it('category spend excludes split receivables but still counts a standalone debt', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([makeBudget()]);
        mockPrisma.expense.findMany.mockResolvedValue([
            { amount: 0, categoryId: 'cat-1', categorySplits: [] },
        ]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const call = mockPrisma.expense.findMany.mock.calls.find((c) => c[0]?.where?.OR);
        expect(call).toBeDefined();
        const where = call[0].where;
        expect(where.isSplitReceivable).toBe(false);
        expect(where.isDebt).toBeUndefined();
    });
});
describe('BudgetAlertService — thresholds count category splits', () => {
    let service;
    const HOUSEHOLD = 'cat-household';
    const GROCERIES = 'cat-groceries';
    const splitRow = {
        amount: 240,
        categoryId: GROCERIES,
        categorySplits: [
            { categoryId: GROCERIES, amount: 205 },
            { categoryId: HOUSEHOLD, amount: 35 },
        ],
    };
    const householdBudget = (allocated, overall) => makeBudget({
        amount: overall,
        categoryAllocations: [
            { categoryId: HOUSEHOLD, amount: allocated, isDeleted: false, category: { id: HOUSEHOLD, name: 'Household' } },
        ],
    });
    beforeEach(async () => {
        jest.clearAllMocks();
        mockPrisma.expense.aggregate.mockResolvedValue({ _sum: { amount: 0 } });
        mockPrisma.expense.groupBy.mockResolvedValue([]);
        mockPrisma.expense.findMany.mockResolvedValue([splitRow]);
        mockPrisma.budgetAlert.createMany.mockResolvedValue({ count: 1 });
        mockPrisma.budgetAlert.update.mockResolvedValue({});
        mockNotifications.sendToUser.mockResolvedValue(true);
        mockPrisma.budgetAlert.findFirst.mockImplementation(async (args) => args?.orderBy ? { id: 'alert-id', notificationSent: false } : null);
        const module = await testing_1.Test.createTestingModule({
            providers: [
                budget_alert_service_1.BudgetAlertService,
                { provide: prisma_service_1.PrismaService, useValue: mockPrisma },
                { provide: notifications_service_1.NotificationsService, useValue: mockNotifications },
            ],
        }).compile();
        service = module.get(budget_alert_service_1.BudgetAlertService);
    });
    it('fires for a split-only category that is over its allocation', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([householdBudget(30, 1000)]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === HOUSEHOLD);
        expect(categoryCalls.length).toBeGreaterThan(0);
    });
    it('measures on the attributed share, not the whole receipt', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([householdBudget(100, 1000)]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const categoryCalls = mockNotifications.sendToUser.mock.calls.filter((c) => c[3]?.categoryId === HOUSEHOLD);
        expect(categoryCalls).toHaveLength(0);
    });
    it('asks for expenses whose own category OR a split matches', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([householdBudget(100, 1000)]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const where = mockPrisma.expense.findMany.mock.calls[0][0].where;
        expect(where.OR).toEqual([
            { categoryId: { in: [HOUSEHOLD] } },
            { categorySplits: { some: { isDeleted: false, categoryId: { in: [HOUSEHOLD] } } } },
        ]);
        expect(where.isPlanned).toBe(false);
        expect(where.isSplitReceivable).toBe(false);
    });
    it('measures the overall threshold on the attributed share too', async () => {
        mockPrisma.budget.findMany.mockResolvedValue([householdBudget(1000, 100)]);
        await service.checkBudgetsForAccount('acc-1', 'PLN');
        const overallCalls = mockNotifications.sendToUser.mock.calls.filter((c) => !c[3]?.categoryId);
        expect(overallCalls).toHaveLength(0);
    });
});
//# sourceMappingURL=budget-alert.service.spec.js.map