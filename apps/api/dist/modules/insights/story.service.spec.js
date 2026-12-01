"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const story_service_1 = require("./story.service");
const translate_1 = require("../../common/utils/translate");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
        chat: { completions: { create: mockChatCreate } },
    })),
}));
function buildDeps() {
    const prisma = {
        account: { findUnique: jest.fn().mockResolvedValue({ encryptionTier: 0 }) },
        spendingStory: { findUnique: jest.fn().mockResolvedValue(null), upsert: jest.fn() },
        user: { findUnique: jest.fn().mockResolvedValue({ aiResponseMode: 'balanced', aiModel: null }) },
        expense: { findMany: jest.fn().mockResolvedValue([]) },
        income: { findMany: jest.fn().mockResolvedValue([]) },
        budget: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const budgetsService = {
        getProgress: jest.fn(),
        getAccountAnchorDay: jest.fn().mockResolvedValue(null),
    };
    const subscriptionsService = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
    const exchangeRateService = {
        getRates: jest.fn().mockResolvedValue({ base: 'USD', rates: { USD: 1, EUR: 0.9, PLN: 4 }, updatedAt: '' }),
    };
    return { prisma, budgetsService, subscriptionsService, exchangeRateService };
}
function promptSent() {
    return mockChatCreate.mock.calls[0][0].messages[0].content;
}
describe('StoryService', () => {
    let service;
    let deps;
    beforeEach(async () => {
        mockChatCreate.mockReset();
        deps = buildDeps();
        const moduleRef = await testing_1.Test.createTestingModule({
            providers: [
                story_service_1.StoryService,
                { provide: config_1.ConfigService, useValue: { get: () => 'sk-test' } },
                { provide: prisma_service_1.PrismaService, useValue: deps.prisma },
                { provide: budgets_service_1.BudgetsService, useValue: deps.budgetsService },
                { provide: usage_tracking_service_1.UsageTrackingService, useValue: deps.subscriptionsService },
                { provide: exchange_rate_service_1.ExchangeRateService, useValue: deps.exchangeRateService },
            ],
        }).compile();
        service = moduleRef.get(story_service_1.StoryService);
    });
    describe('encryption gate', () => {
        it('returns encryptionRestricted with an empty story when full E2E encryption is on', async () => {
            deps.prisma.account.findUnique.mockResolvedValueOnce({ encryptionTier: 2 });
            const res = await service.getSpendingStory('acc-1', 'month', false, 'en', 'user-1', 7, 2026);
            expect(res.encryptionRestricted).toBe(true);
            expect(res.story.blocks).toEqual([]);
            expect(mockChatCreate).not.toHaveBeenCalled();
        });
    });
    describe('cache hit', () => {
        it('returns the cached story for the same period/label without calling OpenAI', async () => {
            const periodStart = new Date(2026, 6, 1);
            const periodEnd = new Date(2026, 7, 0);
            const cached = {
                id: 's1',
                accountId: 'acc-1',
                periodLabel: 'July 2026',
                periodStart,
                periodEnd,
                blocks: [{ type: 'hero_metric', order: 1, content: { title: 'x' } }],
                summary: 'Cached summary',
                currencyCode: 'USD',
                expiresAt: new Date(Date.now() + 1000 * 60 * 60),
                createdAt: new Date('2026-07-10T00:00:00Z'),
            };
            deps.prisma.spendingStory.findUnique.mockResolvedValueOnce(cached);
            const res = await service.getSpendingStory('acc-1', 'month', false, 'en', 'user-1', 7, 2026);
            expect(res.isStale).toBe(false);
            expect(res.story.id).toBe('s1');
            expect(res.story.summary).toBe('Cached summary');
            expect(mockChatCreate).not.toHaveBeenCalled();
            expect(deps.prisma.expense.findMany).not.toHaveBeenCalled();
        });
    });
    describe('financial month (ABA-781)', () => {
        it('looks up and labels the anchored period the month starts in', async () => {
            deps.prisma.spendingStory.findUnique.mockResolvedValueOnce({
                id: 's2',
                accountId: 'acc-1',
                periodLabel: 'October 2026 (Oct 10 – Nov 9)',
                periodStart: new Date(2026, 9, 10),
                periodEnd: new Date(2026, 10, 9, 23, 59, 59, 999),
                blocks: [],
                summary: 'Anchored',
                currencyCode: 'USD',
                expiresAt: new Date(Date.now() + 3600_000),
                createdAt: new Date(),
            });
            const res = await service.getSpendingStory('acc-1', 'month', false, 'en', 'user-1', 10, 2026, 'USD', 10);
            const where = deps.prisma.spendingStory.findUnique.mock.calls[0][0].where.accountId_periodStart_periodEnd;
            expect(where.periodStart).toEqual(new Date(2026, 9, 10));
            expect(where.periodEnd).toEqual(new Date(2026, 10, 9, 23, 59, 59, 999));
            expect(res.story.id).toBe('s2');
        });
    });
    describe('generation — happy path', () => {
        it('parses story blocks JSON, persists via upsert, and tracks AI usage', async () => {
            deps.prisma.expense.findMany
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockChatCreate.mockResolvedValueOnce({
                choices: [
                    {
                        message: {
                            content: JSON.stringify({
                                blocks: [
                                    { type: 'hero_metric', order: 1, content: { title: 'Total spent', metrics: [], tone: 'positive' } },
                                ],
                                summary: 'Great month!',
                            }),
                        },
                    },
                ],
            });
            deps.prisma.spendingStory.upsert.mockResolvedValueOnce({
                id: 's2',
                accountId: 'acc-1',
                periodLabel: 'July 2026',
                periodStart: new Date(2026, 6, 1),
                periodEnd: new Date(2026, 7, 0),
                blocks: [{ type: 'hero_metric', order: 1, content: { title: 'Total spent', metrics: [], tone: 'positive' } }],
                summary: 'Great month!',
                createdAt: new Date('2026-07-18T00:00:00Z'),
            });
            const res = await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026);
            expect(mockChatCreate).toHaveBeenCalledTimes(1);
            expect(res.story.id).toBe('s2');
            expect(res.story.summary).toBe('Great month!');
            expect(res.story.blocks).toHaveLength(1);
            expect(deps.subscriptionsService.trackAiUsage).toHaveBeenCalledWith('user-1', 'story', 3.0, 'acc-1');
        });
        it('localizes remaining English labels in story blocks for a non-English language', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockChatCreate.mockResolvedValueOnce({
                choices: [
                    {
                        message: {
                            content: JSON.stringify({
                                blocks: [
                                    { type: 'chart', order: 1, content: { title: 'Spending', chartConfig: { chartType: 'donut', title: 'x', data: [{ label: 'Uncategorized', value: 10 }] } } },
                                ],
                                summary: 'Podsumowanie',
                            }),
                        },
                    },
                ],
            });
            deps.prisma.spendingStory.upsert.mockImplementationOnce(({ create }) => Promise.resolve({
                id: 's3',
                accountId: 'acc-1',
                periodLabel: 'Lipiec 2026',
                periodStart: new Date(2026, 6, 1),
                periodEnd: new Date(2026, 7, 0),
                blocks: create.blocks,
                summary: create.summary,
                createdAt: new Date('2026-07-18T00:00:00Z'),
            }));
            const res = await service.getSpendingStory('acc-1', 'month', true, 'pl', 'user-1', 7, 2026);
            const chartBlock = res.story.blocks[0];
            expect(chartBlock.content.chartConfig.data[0].label).toBe('Bez kategorii');
        });
    });
    describe('malformed OpenAI response', () => {
        it('degrades to an empty story when the model returns non-JSON content', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockChatCreate.mockResolvedValueOnce({ choices: [{ message: { content: 'not valid json' } }] });
            deps.prisma.spendingStory.upsert.mockResolvedValueOnce({
                id: 's4',
                accountId: 'acc-1',
                periodLabel: 'July 2026',
                periodStart: new Date(2026, 6, 1),
                periodEnd: new Date(2026, 7, 0),
                blocks: [],
                summary: '',
                createdAt: new Date('2026-07-18T00:00:00Z'),
            });
            const res = await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026);
            expect(res.story.blocks).toEqual([]);
            expect(res.story.summary).toBe('');
            expect(deps.subscriptionsService.trackAiUsage).toHaveBeenCalled();
        });
    });
    describe('budget anchor propagation', () => {
        it('resolves the account anchor once and forwards it to every getProgress call, so the story agrees with GET /budgets/:id/progress', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([
                { id: 'b1', name: 'Groceries', amount: '300', currencyCode: 'USD' },
                { id: 'b2', name: 'Transport', amount: '100', currencyCode: 'EUR' },
            ]);
            deps.budgetsService.getAccountAnchorDay.mockResolvedValueOnce(15);
            deps.budgetsService.getProgress
                .mockResolvedValueOnce({ spent: 120, percentageUsed: 40 })
                .mockResolvedValueOnce({ spent: 50, percentageUsed: 50 });
            mockChatCreate.mockResolvedValueOnce({
                choices: [{ message: { content: JSON.stringify({ blocks: [], summary: 'ok' }) } }],
            });
            deps.prisma.spendingStory.upsert.mockResolvedValueOnce({
                id: 's5',
                accountId: 'acc-1',
                periodLabel: 'July 2026',
                periodStart: new Date(2026, 6, 1),
                periodEnd: new Date(2026, 7, 0),
                blocks: [],
                summary: 'ok',
                createdAt: new Date('2026-07-18T00:00:00Z'),
            });
            await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026);
            expect(deps.budgetsService.getAccountAnchorDay).toHaveBeenCalledTimes(1);
            expect(deps.budgetsService.getAccountAnchorDay).toHaveBeenCalledWith('acc-1');
            expect(deps.budgetsService.getProgress).toHaveBeenNthCalledWith(1, 'acc-1', 'b1', 15);
            expect(deps.budgetsService.getProgress).toHaveBeenNthCalledWith(2, 'acc-1', 'b2', 15);
        });
    });
    describe('OpenAI call failure', () => {
        it('returns an unavailable-story fallback and does not track usage when the OpenAI call throws', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockChatCreate.mockRejectedValueOnce(new Error('rate limited'));
            const res = await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026);
            expect(res.isStale).toBe(true);
            expect(res.story.blocks).toEqual([]);
            expect(res.story.summary).toBe('Unable to generate story at this time.');
            expect(deps.prisma.spendingStory.upsert).not.toHaveBeenCalled();
            expect(deps.subscriptionsService.trackAiUsage).not.toHaveBeenCalled();
        });
    });
    describe('display currency / FX conversion', () => {
        const expenseRow = (over = {}) => ({
            id: 'e1',
            amount: '100',
            currencyCode: 'PLN',
            description: 'Biedronka',
            date: new Date(2026, 6, 20),
            categoryId: 'c1',
            category: { name: 'Groceries', color: '#fff' },
            ...over,
        });
        function mockGeneration(id) {
            mockChatCreate.mockResolvedValueOnce({
                choices: [{ message: { content: JSON.stringify({ blocks: [], summary: 'ok' }) } }],
            });
            deps.prisma.spendingStory.upsert.mockImplementationOnce(({ create }) => Promise.resolve({
                ...create,
                id,
                createdAt: new Date('2026-07-26T00:00:00Z'),
            }));
        }
        it('labels the story in the caller display currency and converts every amount into it', async () => {
            deps.prisma.expense.findMany
                .mockResolvedValueOnce([
                expenseRow({ id: 'e-usd', amount: '10', currencyCode: 'USD', description: 'Claude' }),
                expenseRow({ id: 'e-pln', amount: '100', currencyCode: 'PLN' }),
            ])
                .mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([{ amount: '23', currencyCode: 'EUR' }]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            deps.exchangeRateService.getRates.mockResolvedValueOnce({ base: 'PLN', rates: { PLN: 1, USD: 0.25, EUR: 0.23 }, updatedAt: '' });
            mockGeneration('s-pln');
            await service.getSpendingStory('acc-1', 'month', true, 'ru', 'user-1', 7, 2026, 'PLN');
            expect(deps.exchangeRateService.getRates).toHaveBeenCalledWith('PLN');
            expect(promptSent()).toContain('- Currency: PLN');
            expect(promptSent()).toContain('- Total spent: 140.00');
            expect(promptSent()).toContain('- Total income: 100.00');
            expect(promptSent()).toContain('- Net savings: -40.00');
            expect(deps.prisma.spendingStory.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: expect.objectContaining({ currencyCode: 'PLN' }) }));
        });
        it('converts budget limits and spend out of the budget currency', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([
                { id: 'b1', name: 'Transport', amount: '100', currencyCode: 'EUR' },
            ]);
            deps.budgetsService.getProgress.mockResolvedValueOnce({ spent: 23, percentageUsed: 23 });
            deps.exchangeRateService.getRates.mockResolvedValueOnce({ base: 'PLN', rates: { PLN: 1, EUR: 0.23 }, updatedAt: '' });
            mockGeneration('s-budget');
            await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026, 'PLN');
            expect(promptSent()).toContain('434.78');
            expect(promptSent()).toContain('"spent":100');
        });
        it('regenerates instead of serving a cached story in another currency', async () => {
            deps.prisma.spendingStory.findUnique.mockResolvedValueOnce({
                id: 's-stale-usd',
                accountId: 'acc-1',
                periodLabel: 'July 2026',
                periodStart: new Date(2026, 6, 1),
                periodEnd: new Date(2026, 7, 0),
                blocks: [],
                summary: 'Cached in dollars',
                currencyCode: 'USD',
                expiresAt: new Date(Date.now() + 1000 * 60 * 60),
                createdAt: new Date('2026-08-03T00:00:00Z'),
            });
            deps.prisma.expense.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockGeneration('s-fresh');
            const res = await service.getSpendingStory('acc-1', 'month', false, 'en', 'user-1', 7, 2026, 'PLN');
            expect(deps.prisma.expense.findMany).toHaveBeenCalled();
            expect(res.story.id).toBe('s-fresh');
        });
        it('skips the rate lookup when everything is already in the display currency', async () => {
            deps.prisma.expense.findMany.mockResolvedValueOnce([expenseRow()]).mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            mockGeneration('s-single');
            const res = await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026, 'PLN');
            expect(deps.exchangeRateService.getRates).not.toHaveBeenCalled();
            expect(res.fxApproximate).toBeFalsy();
            expect(promptSent()).toContain('- Currency: PLN');
        });
        it('excludes amounts with no known rate and reports fxApproximate', async () => {
            deps.prisma.expense.findMany
                .mockResolvedValueOnce([
                expenseRow({ id: 'e-gbp', amount: '20', currencyCode: 'GBP' }),
                expenseRow({ id: 'e-pln', amount: '100', currencyCode: 'PLN' }),
            ])
                .mockResolvedValueOnce([]);
            deps.prisma.income.findMany.mockResolvedValueOnce([]);
            deps.prisma.budget.findMany.mockResolvedValueOnce([]);
            deps.exchangeRateService.getRates.mockResolvedValueOnce({ base: 'PLN', rates: { PLN: 1, USD: 0.25 }, updatedAt: '' });
            mockGeneration('s-approx');
            const res = await service.getSpendingStory('acc-1', 'month', true, 'en', 'user-1', 7, 2026, 'PLN');
            expect(res.fxApproximate).toBe(true);
            expect(promptSent()).toContain('- Total spent: 100.00');
        });
    });
});
describe('StoryService.computePeriod locale', () => {
    it('labels a month in Brazilian Portuguese for br', () => {
        const { periodLabel } = story_service_1.StoryService.prototype.computePeriod(new Date(2026, 4, 10), 'month', 'br');
        expect(periodLabel).toBe('Maio 2026');
    });
});
describe('StoryService prompt language names', () => {
    it('asks the model for European Portuguese for pt and Brazilian Portuguese for br', () => {
        const names = story_service_1.StoryService.LANGUAGE_NAMES;
        expect([names.pt, names.br]).toEqual(['European Portuguese', 'Brazilian Portuguese']);
    });
});
describe('story label safety net for pt and br', () => {
    it('replaces leftover English labels with Portuguese ones in both variants', () => {
        const blocks = [{ label: 'Uncategorized' }, { label: 'Total' }, { name: 'Other' }];
        const expected = [{ label: 'Sem categoria' }, { label: 'Total' }, { name: 'Outros' }];
        expect((0, translate_1.localizeStoryBlocks)(blocks, 'pt')).toEqual(expected);
        expect((0, translate_1.localizeStoryBlocks)(blocks, 'br')).toEqual(expected);
        expect((0, translate_1.translateUncategorized)('br')).toBe('Sem categoria');
    });
});
//# sourceMappingURL=story.service.spec.js.map