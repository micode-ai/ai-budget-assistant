"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const analytics_service_1 = require("../../modules/analytics/analytics.service");
const wallet_service_1 = require("../../modules/wallet/wallet.service");
const safe_to_spend_service_1 = require("../../modules/insights/safe-to-spend.service");
const wrapped_service_1 = require("../../modules/insights/wrapped.service");
const story_service_1 = require("../../modules/insights/story.service");
const real_salary_service_1 = require("../../modules/insights/real-salary/real-salary.service");
const digest_service_1 = require("../../modules/reports/digest.service");
const report_scheduler_service_1 = require("../../modules/reports/report-scheduler.service");
const gamification_service_1 = require("../../modules/gamification/gamification.service");
const goal_planner_service_1 = require("../../modules/ai/services/goal-planner.service");
const NOW = new Date('2026-10-15T12:00:00.000Z');
const day = (d) => new Date(`${d}T12:00:00.000Z`);
function matches(row, where) {
    if (!where)
        return true;
    for (const [key, cond] of Object.entries(where)) {
        if (cond === undefined)
            continue;
        if (key === 'OR') {
            if (!cond.some((c) => matches(row, c)))
                return false;
            continue;
        }
        if (key === 'AND') {
            if (!cond.every((c) => matches(row, c)))
                return false;
            continue;
        }
        const value = row[key] ?? (key === 'isSplitReceivable' || key === 'isDeleted' ? false : undefined);
        if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
            if (value === undefined)
                continue;
            const a = value instanceof Date ? value.getTime() : value;
            const b = cond instanceof Date ? cond.getTime() : cond;
            if (a !== b)
                return false;
            continue;
        }
        const c = cond;
        if ('in' in c) {
            if (value !== undefined && !c.in.includes(value))
                return false;
            continue;
        }
        if ('gte' in c || 'lte' in c || 'gt' in c || 'lt' in c) {
            if (value === undefined)
                continue;
            const t = value instanceof Date ? value.getTime() : Number(value);
            if (c.gte !== undefined && t < new Date(c.gte).getTime())
                return false;
            if (c.lte !== undefined && t > new Date(c.lte).getTime())
                return false;
            if (c.gt !== undefined && t <= new Date(c.gt).getTime())
                return false;
            if (c.lt !== undefined && t >= new Date(c.lt).getTime())
                return false;
            continue;
        }
    }
    return true;
}
function incomeModel(rows, wheres) {
    const pick = (args = {}) => {
        wheres.push(args.where ?? {});
        return rows.filter((r) => matches(r, args.where));
    };
    return {
        findMany: jest.fn(async (args) => pick(args)),
        count: jest.fn(async (args) => pick(args).length),
        aggregate: jest.fn(async (args) => {
            const hit = pick(args);
            return { _sum: { amount: hit.length ? hit.reduce((s, r) => s + Number(r.amount), 0) : null } };
        }),
        groupBy: jest.fn(async (args) => {
            const hit = pick(args);
            const groups = new Map();
            for (const r of hit) {
                const key = args.by.map((k) => r[k]).join('|');
                const g = groups.get(key) ?? { ...Object.fromEntries(args.by.map((k) => [k, r[k]])), _sum: { amount: 0 } };
                g._sum.amount += Number(r.amount);
                groups.set(key, g);
            }
            return [...groups.values()];
        }),
    };
}
function defaultModel() {
    return new Proxy({}, {
        get: (target, method) => {
            if (!target[method]) {
                target[method] = jest.fn(async () => {
                    if (method === 'findMany' || method === 'groupBy')
                        return [];
                    if (method === 'count')
                        return 0;
                    if (method === 'aggregate')
                        return { _sum: { amount: null, fromAmount: null, toAmount: null } };
                    if (method === 'findUnique' || method === 'findFirst')
                        return null;
                    return {};
                });
            }
            return target[method];
        },
    });
}
function fakePrisma(incomes, overrides = {}) {
    const wheres = [];
    const models = { income: incomeModel(incomes, wheres), ...overrides };
    const prisma = new Proxy({}, {
        get: (_t, model) => {
            if (model === 'incomeWheres')
                return wheres;
            if (model === '$transaction')
                return async (x) => (Array.isArray(x) ? Promise.all(x) : x(prisma));
            if (!models[model])
                models[model] = defaultModel();
            return models[model];
        },
    });
    return prisma;
}
const rates = { getRates: jest.fn(async () => ({ rates: { PLN: 1, EUR: 0.25, USD: 0.27 } })) };
const cache = () => ({ get: jest.fn(async () => null), set: jest.fn(async () => undefined), del: jest.fn(async () => undefined), delByPrefix: jest.fn(async () => undefined) });
const plain = (over = {}) => ({
    id: 'i', accountId: 'a1', userId: 'u1', amount: 0, currencyCode: 'PLN', date: day('2026-10-05'),
    description: 'Salary', isDeleted: false, isDebt: false, isDebtRepayment: false, clientId: 'c', ...over,
});
const flagged = (over = {}) => plain({ id: 'settle', clientId: 'settle', amount: 777, description: 'Group settle-up', isSplitReceivable: true, ...over });
async function twice(base, extra, run) {
    const withoutFlag = fakePrisma(base);
    const withFlag = fakePrisma([...base, ...extra]);
    const settle = async (p) => {
        try {
            return { ok: await run(p) };
        }
        catch (e) {
            return { error: String(e) };
        }
    };
    const a = await settle(withoutFlag);
    const b = await settle(withFlag);
    return { a, b, wheres: [...withoutFlag.incomeWheres, ...withFlag.incomeWheres] };
}
function expectEveryIncomeQueryExcludes(wheres) {
    expect(wheres.length).toBeGreaterThan(0);
    for (const w of wheres) {
        expect(w.isSplitReceivable).toBe(false);
        expect(w.isDebt).toBeUndefined();
    }
}
beforeAll(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterAll(() => jest.useRealTimers());
const salary = [plain({ id: 's1', clientId: 's1', amount: 3000 }), plain({ id: 's2', clientId: 's2', amount: 200, isSplitReceivable: false, currencyCode: 'EUR' })];
describe('income totals exclude split-receivable incomes and are otherwise unchanged (task H1)', () => {
    it('AnalyticsService.getSummary — totalIncome', async () => {
        const { a, b, wheres } = await twice(salary, [flagged()], (p) => new analytics_service_1.AnalyticsService(p, cache()).getSummary('a1', day('2026-10-01'), day('2026-10-31')));
        expect(a.ok.totalIncome).toBe(3200);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('AnalyticsService.getProjectBreakdown — a project`s income total filters the linked income', async () => {
        const p = fakePrisma([]);
        await new analytics_service_1.AnalyticsService(p, cache()).getProjectBreakdown('a1');
        const include = p.project.findMany.mock.calls[0][0].include;
        expect(include.projectIncomes.where.income).toEqual({ isSplitReceivable: false });
        expect(include.projectExpenses.where.expense).toEqual({ isSplitReceivable: false });
    });
    it('WalletService.getSummary — balance and totalIncomes per currency', async () => {
        const run = (p) => {
            p.walletBalance.findMany.mockResolvedValue([{ currencyCode: 'PLN', initialAmount: 100, isDeleted: false }]);
            return new wallet_service_1.WalletService(p).getSummary('a1');
        };
        const { a, b, wheres } = await twice(salary, [flagged(), flagged({ id: 'f2', currencyCode: 'USD' })], run);
        const pln = a.ok.balances.find((s) => s.currencyCode === 'PLN');
        expect(pln.totalIncomes).toBe(3000);
        expect(pln.currentBalance).toBe(3100);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('WalletService.getSummariesForAccounts — every account card', async () => {
        const run = (p) => {
            p.accountMember.findMany.mockResolvedValue([{ accountId: 'a1', account: { id: 'a1', name: 'Main', type: 'personal', currencyCode: 'PLN', encryptionTier: 0, isActive: true } }]);
            p.account.findMany.mockResolvedValue([{ id: 'a1', name: 'Main', type: 'personal', currencyCode: 'PLN', encryptionTier: 0 }]);
            p.walletBalance.findMany.mockResolvedValue([{ accountId: 'a1', currencyCode: 'PLN', initialAmount: 0, isDeleted: false }]);
            return new wallet_service_1.WalletService(p).getSummariesForAccounts('u1');
        };
        const { a, b, wheres } = await twice(salary, [flagged()], run);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('WalletService.getBalanceHistory — daily points', async () => {
        const run = (p) => {
            p.walletBalance.findMany.mockResolvedValue([{ currencyCode: 'PLN', initialAmount: 100, isDeleted: false }]);
            return new wallet_service_1.WalletService(p).getBalanceHistory('a1', 30);
        };
        const { a, b, wheres } = await twice(salary, [flagged()], run);
        expect(a.ok.points.length).toBeGreaterThan(0);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('WalletService.getMonthlyBalanceHistory — monthly net change', async () => {
        const { a, b, wheres } = await twice(salary, [flagged()], (p) => new wallet_service_1.WalletService(p).getMonthlyBalanceHistory('a1', 3));
        const months = a.ok.months;
        expect(JSON.stringify(months)).toContain('3000');
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('SafeToSpendService — inferred monthly income ignores a recurring flagged inflow', async () => {
        const base = [
            plain({ id: 'm1', amount: 3000, date: day('2026-07-20') }),
            plain({ id: 'm2', amount: 3000, date: day('2026-08-20') }),
            plain({ id: 'm3', amount: 3000, date: day('2026-09-20') }),
        ];
        const extra = [
            flagged({ id: 'f1', amount: 5000, date: day('2026-07-25') }),
            flagged({ id: 'f2', amount: 5000, date: day('2026-08-25') }),
            flagged({ id: 'f3', amount: 5000, date: day('2026-09-25') }),
        ];
        const run = (p) => {
            const svc = new safe_to_spend_service_1.SafeToSpendService(p, {}, rates, cache());
            return svc.inferMonthlyIncome('a1', 'PLN', { PLN: 1 }, day('2026-10-31'), NOW);
        };
        const { a, b, wheres } = await twice(base, extra, run);
        expect(a.ok.expectedIncome).toBe(3000);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    const wrappedDeps = () => [
        rates,
        cache(),
        { getPriceIndexSeries: jest.fn(async () => []), getPersonalInflation: jest.fn(async () => null) },
        { getStreak: jest.fn(async () => ({ currentStreak: 0, longestStreak: 0 })) },
    ];
    it('WrappedService.getWrapped — yearly deck', async () => {
        const { a, b, wheres } = await twice(salary, [flagged()], (p) => new wrapped_service_1.WrappedService(p, ...wrappedDeps()).getWrapped('a1', 'u1', 'PLN', 2026));
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('WrappedService.getMonthlyWrapped — monthly deck', async () => {
        const { a, b, wheres } = await twice(salary, [flagged()], (p) => new wrapped_service_1.WrappedService(p, ...wrappedDeps()).getMonthlyWrapped('a1', 'u1', 'PLN', 2026, 10));
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('DigestService.getDigest — totalIncome, savings rate, change vs last month', async () => {
        const base = [...salary, plain({ id: 'prev', amount: 1000, date: day('2026-09-10') })];
        const run = (p) => {
            p.account.findUnique.mockResolvedValue({ encryptionTier: 0, currencyCode: 'PLN' });
            p.monthlyDigestCache.upsert.mockImplementation(async (args) => ({ createdAt: NOW, ...args.create }));
            return new digest_service_1.DigestService(p).getDigest('a1', '2026-10');
        };
        const { a, b, wheres } = await twice(base, [flagged(), flagged({ id: 'f2', date: day('2026-09-12') })], run);
        expect(JSON.stringify(a)).toContain('"totalIncome":3000');
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('ReportSchedulerService — weekly e-mail and monthly digest figures', async () => {
        const user = {
            id: 'u1', email: 'u@example.com', name: 'U', weeklyEmailEnabled: true, monthlyDigestEnabled: true, language: 'en',
            subscription: { tier: 'business' },
            accountMembers: [{ account: { id: 'a1', name: 'Main', currencyCode: 'PLN', encryptionTier: 0 } }],
        };
        const base = [plain({ id: 'w', amount: 900, date: day('2026-10-12') }), plain({ id: 'm', amount: 2500, date: day('2026-09-05') })];
        const extra = [flagged({ date: day('2026-10-13') }), flagged({ id: 'f2', date: day('2026-09-06') })];
        const run = async (p) => {
            p.user.findUnique.mockResolvedValue(user);
            p.user.findMany.mockResolvedValue([user]);
            const mail = { sendWeeklyReport: jest.fn(async () => undefined), sendMonthlyDigest: jest.fn(async () => undefined) };
            const svc = new report_scheduler_service_1.ReportSchedulerService(p, mail, rates);
            await svc.processWeeklyEmailsForUser('u1');
            await svc.processMonthlyDigests(new Date(2026, 9, 1, 9));
            return { weekly: mail.sendWeeklyReport.mock.calls, monthly: mail.sendMonthlyDigest.mock.calls };
        };
        const { a, b, wheres } = await twice(base, extra, run);
        expect(a.ok.weekly).toHaveLength(1);
        expect(a.ok.monthly).toHaveLength(1);
        expect(JSON.stringify(a.ok.weekly)).toContain('900');
        expect(JSON.stringify(a.ok.monthly)).toContain('2500');
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('GamificationService.checkAchievements — the net-positive-month income sum', async () => {
        const run = (p) => {
            const streak = {
                updateStreak: jest.fn(async () => ({ currentStreak: 1, longestStreak: 1, isNewDay: false })),
                getStreak: jest.fn(async () => ({ currentStreak: 1, longestStreak: 1 })),
            };
            p.expense.aggregate.mockResolvedValue({ _sum: { amount: 1000 } });
            return new gamification_service_1.GamificationService(p, streak).checkAchievements('a1', 'u1');
        };
        const { a, b, wheres } = await twice([plain({ id: 'tiny', amount: 10 })], [flagged({ amount: 5000 })], run);
        expect(b).toEqual(a);
        const sums = wheres.filter((w) => w.date);
        expectEveryIncomeQueryExcludes(sums);
    });
    it('StoryService — the period income the narrative is built from', async () => {
        const run = async (p) => {
            const svc = new story_service_1.StoryService({ get: () => 'test-key' }, p, {}, {}, rates);
            svc.openai = { chat: { completions: { create: jest.fn(async () => { throw new Error('no network in tests'); }) } } };
            return svc.generateStory('a1', day('2026-10-01'), day('2026-10-31'), 'Oct', 'en', 0, 'balanced', 'u1', 'PLN');
        };
        const { a, b, wheres } = await twice(salary, [flagged()], run);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('GoalPlannerService.generatePlan — average monthly income', async () => {
        const run = async (p) => {
            p.savingsGoal.findFirst.mockResolvedValue({ id: 'g1', accountId: 'a1', userId: 'u1', name: 'Car', targetAmount: 1000, currentAmount: 0, currencyCode: 'PLN', deadline: day('2027-06-01') });
            const svc = new goal_planner_service_1.GoalPlannerService({ get: () => 'test-key' }, p);
            svc.openai = { chat: { completions: { create: jest.fn(async () => { throw new Error('no network in tests'); }) } } };
            return svc.generatePlan('a1', 'g1', 'u1');
        };
        const { a, b, wheres } = await twice(salary, [flagged()], run);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
    it('RealSalaryService — the salary history it reads', async () => {
        const run = async (p) => {
            p.account.findUnique.mockResolvedValue({ encryptionTier: 0 });
            p.user.findUnique.mockResolvedValue({ timezone: 'UTC', inflationCountry: 'PL' });
            p.salaryProfile.findUnique.mockResolvedValue({ salaryKey: 'desc:salary', manualPreviousMonthly: null });
            const any = () => new Proxy({}, { get: () => jest.fn(async () => null) });
            const svc = new real_salary_service_1.RealSalaryService(p, cache(), rates, any(), any(), any());
            return svc.compute('a1', 'u1', 'PLN');
        };
        const { a, b, wheres } = await twice(salary, [flagged()], run);
        expect(b).toEqual(a);
        expectEveryIncomeQueryExcludes(wheres);
    });
});
//# sourceMappingURL=income-split-receivable.spec.js.map