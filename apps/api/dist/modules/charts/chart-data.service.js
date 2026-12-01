"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var ChartDataService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChartDataService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const safe_to_spend_service_1 = require("../insights/safe-to-spend.service");
const upcoming_obligations_1 = require("../../common/utils/upcoming-obligations");
const debts_service_1 = require("../debts/debts.service");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const refund_netting_1 = require("../../common/utils/refund-netting");
const expense_filters_1 = require("../../common/utils/expense-filters");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const app_locale_1 = require("../../common/utils/app-locale");
const cash_flow_dates_1 = require("../../common/utils/cash-flow-dates");
const chart_aggregation_util_1 = require("./chart-aggregation.util");
const chart_labels_1 = require("./chart-labels");
const chart_period_util_1 = require("./chart-period.util");
const MAX_BUDGET_ROWS = 6;
const DAY_MS = 86_400_000;
const UPCOMING_DAYS = 30;
const MAX_UPCOMING_ROWS = 7;
const MAX_GOALS = 4;
const SHARED_ACCOUNT_TYPES = new Set(['shared', 'business', 'trip']);
const round2 = (n) => Math.round(n * 100) / 100;
const utcDate = (key) => new Date(`${key}T00:00:00.000Z`);
function sumMap(m) {
    let s = 0;
    for (const v of m.values())
        s += v;
    return s;
}
let ChartDataService = ChartDataService_1 = class ChartDataService {
    constructor(prisma, budgets, safeToSpend, exchangeRates, debts) {
        this.prisma = prisma;
        this.budgets = budgets;
        this.safeToSpend = safeToSpend;
        this.exchangeRates = exchangeRates;
        this.debts = debts;
        this.logger = new common_1.Logger(ChartDataService_1.name);
    }
    async load(input) {
        const { req, encryptionTier } = input;
        if (encryptionTier >= 2)
            return { refusal: 'encrypted_full' };
        if (encryptionTier === 1 &&
            (req.type === 'by_category' ||
                req.type === 'budgets' ||
                req.type === 'top_merchants' ||
                req.type === 'category_trends' ||
                req.type === 'upcoming_charges' ||
                req.type === 'goals_debts')) {
            return { refusal: 'encrypted_names' };
        }
        switch (req.type) {
            case 'spending_period':
                return this.spendingPeriod(input);
            case 'month_vs_month':
                return this.monthVsMonth(input);
            case 'by_category':
                return this.byCategory(input);
            case 'budgets':
                return this.budgetsChart(input);
            case 'safe_to_spend':
                return this.safeToSpendChart(input);
            case 'income_vs_expense':
                return this.incomeVsExpense(input);
            case 'top_merchants':
                return this.topMerchants(input);
            case 'spending_calendar':
                return this.spendingCalendar(input);
            case 'category_trends':
                return this.categoryTrends(input);
            case 'upcoming_charges':
                return this.upcomingCharges(input);
            case 'member_split':
                return this.memberSplit(input);
            case 'goals_debts':
                return this.goalsDebts(input);
            default:
                return { refusal: 'no_data' };
        }
    }
    async loadRange(accountId, currency, from, to, withMerchant = false, withUser = false) {
        const range = { gte: utcDate(from), lte: utcDate(to) };
        const [rawRows, rawRefunds] = await Promise.all([
            this.prisma.expense.findMany({
                where: {
                    accountId,
                    isDeleted: false,
                    isPlanned: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    date: range,
                },
                select: {
                    id: true,
                    amount: true,
                    currencyCode: true,
                    date: true,
                    categoryId: true,
                    ...(withMerchant ? { merchant: true } : {}),
                    ...(withUser ? { userId: true, paidByUserId: true } : {}),
                    categorySplits: {
                        where: { isDeleted: false },
                        select: { categoryId: true, amount: true },
                    },
                },
            }),
            (0, refund_netting_1.loadRefundsInRange)(this.prisma, accountId, range),
        ]);
        const rows = rawRows.map((r) => ({
            id: r.id,
            amount: Number(r.amount),
            currencyCode: r.currencyCode,
            date: r.date,
            categoryId: r.categoryId ?? null,
            ...(withMerchant ? { merchant: r.merchant ?? null } : {}),
            ...(withUser ? { userId: r.paidByUserId ?? r.userId ?? null } : {}),
            categorySplits: (r.categorySplits ?? []).map((s) => ({
                categoryId: s.categoryId,
                amount: Number(s.amount),
            })),
        }));
        const refunds = rawRefunds.map((f) => ({
            amount: Number(f.amount),
            currencyCode: f.currencyCode,
            date: f.date,
            refundOfExpense: f.refundOfExpense
                ? {
                    id: '',
                    amount: Number(f.refundOfExpense.amount),
                    currencyCode: f.currencyCode,
                    date: f.date,
                    categoryId: f.refundOfExpense.categoryId ?? null,
                    ...(withUser
                        ? { userId: f.refundOfExpense.paidByUserId ?? f.refundOfExpense.userId ?? null }
                        : {}),
                    categorySplits: (f.refundOfExpense.categorySplits ?? []).map((s) => ({
                        categoryId: s.categoryId,
                        amount: Number(s.amount),
                    })),
                }
                : null,
        }));
        const empty = rows.length === 0 && refunds.length === 0;
        if (empty)
            return { rows, refunds, fxApproximate: false, empty };
        const needsRates = [...rows, ...refunds].some((r) => r.currencyCode !== currency);
        const rates = needsRates ? await (0, fx_1.getRatesSafe)(this.exchangeRates, currency) : null;
        const cr = (0, chart_aggregation_util_1.convertRows)(rows, currency, rates);
        const cf = (0, chart_aggregation_util_1.convertRows)(refunds, currency, rates);
        return {
            rows: cr.rows,
            refunds: cf.rows,
            fxApproximate: cr.fxApproximate || cf.fxApproximate,
            empty,
        };
    }
    async loadCategoryIndex(accountId) {
        const cats = await this.prisma.category.findMany({
            where: { accountId },
            select: { id: true, name: true, parentId: true },
        });
        return new Map(cats.map((c) => [c.id, { name: c.name, parentId: c.parentId ?? null }]));
    }
    categoryName(lang, byId, id) {
        return id === null
            ? (0, chart_labels_1.chartLabel)(lang, 'unnamed')
            : (byId.get(id)?.name ?? (0, chart_labels_1.chartLabel)(lang, 'unnamed'));
    }
    shortDate(lang, key, withYear = false) {
        return new Intl.DateTimeFormat((0, app_locale_1.toIntlLocale)(lang), {
            day: 'numeric',
            month: 'short',
            ...(withYear ? { year: 'numeric' } : {}),
            timeZone: 'UTC',
        }).format(utcDate(key));
    }
    midpoint(w) {
        return (0, chart_period_util_1.addDays)(w.from, Math.floor((0, chart_period_util_1.daysBetween)(w.from, w.to) / 2));
    }
    periodTitle(lang, req, from, to, today) {
        if (req.period === 'this_month' || req.period === 'last_month') {
            return new Intl.DateTimeFormat((0, app_locale_1.toIntlLocale)(lang), {
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
            }).format(utcDate(this.midpoint({ from, to })));
        }
        const year = today.slice(0, 4);
        const withYear = from.slice(0, 4) !== year || to.slice(0, 4) !== year;
        return `${this.shortDate(lang, from, withYear)} – ${this.shortDate(lang, to, withYear)}`;
    }
    slotsOf(lang, w) {
        const slots = [];
        const locale = (0, app_locale_1.toIntlLocale)(lang);
        if (w.bucket === 'day') {
            const weekdays = (0, chart_period_util_1.daysBetween)(w.from, w.to) + 1 <= 7;
            for (let k = w.from; k <= w.to; k = (0, chart_period_util_1.addDays)(k, 1)) {
                slots.push({
                    start: k,
                    label: weekdays
                        ? new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(utcDate(k))
                        : String(Number(k.slice(8, 10))),
                });
            }
        }
        else if (w.bucket === 'week') {
            for (let m = (0, chart_period_util_1.mondayOf)(w.from); m <= w.to; m = (0, chart_period_util_1.addDays)(m, 7)) {
                slots.push({ start: m, label: this.shortDate(lang, m < w.from ? w.from : m) });
            }
        }
        else {
            const multiYear = w.from.slice(0, 4) !== w.to.slice(0, 4);
            const fmt = new Intl.DateTimeFormat(locale, {
                month: 'short',
                ...(multiYear ? { year: '2-digit' } : {}),
                timeZone: 'UTC',
            });
            for (let k = `${w.from.slice(0, 7)}-01`; k <= w.to;) {
                slots.push({ start: k, label: fmt.format(utcDate(k)) });
                const [y, m] = k.split('-').map(Number);
                k = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
            }
        }
        return slots;
    }
    async spendingPeriod(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const w = (0, chart_period_util_1.resolveWindow)(i.req, now, i.timezone, anchor);
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to);
        if (cur.empty)
            return { refusal: 'no_data' };
        const elapsedEnd = today >= w.from && today < w.to ? today : w.to;
        const elapsedDays = Math.max(1, (0, chart_period_util_1.daysBetween)(w.from, elapsedEnd) + 1);
        const sameLenEnd = (0, chart_period_util_1.addDays)(w.prevFrom, elapsedDays - 1);
        const prevEnd = sameLenEnd < w.prevTo ? sameLenEnd : w.prevTo;
        const prev = await this.loadRange(i.accountId, i.currency, w.prevFrom, prevEnd);
        const prevTotal = sumMap((0, chart_aggregation_util_1.bucketByDay)(prev.rows, prev.refunds, w.prevFrom, prevEnd));
        const daily = (0, chart_aggregation_util_1.bucketByDay)(cur.rows, cur.refunds, w.from, elapsedEnd);
        const total = Math.max(0, round2(sumMap(daily)));
        if (total <= 0)
            return { refusal: 'no_data' };
        const curToDate = Math.max(0, round2(sumMap((0, chart_aggregation_util_1.bucketByDay)(cur.rows, cur.refunds, w.from, elapsedEnd))));
        const changePct = prevTotal > 0 ? Math.round(((curToDate - prevTotal) / prevTotal) * 100) : null;
        const slots = this.slotsOf(i.lang, w);
        const slotKey = (k) => w.bucket === 'day' ? k : w.bucket === 'week' ? (0, chart_period_util_1.mondayOf)(k) : `${k.slice(0, 7)}-01`;
        const sums = new Map();
        for (const [k, v] of daily)
            sums.set(slotKey(k), (sums.get(slotKey(k)) ?? 0) + v);
        const todaySlot = slotKey(today);
        const buckets = slots
            .filter((s) => s.start <= elapsedEnd)
            .map((s) => ({
            label: s.label,
            amount: round2(sums.get(s.start) ?? 0),
            isToday: s.start === todaySlot,
        }));
        const average = round2(total / (w.bucket === 'day' ? elapsedDays : Math.max(1, buckets.length)));
        return {
            data: {
                kind: 'spending_period',
                title: this.periodTitle(i.lang, i.req, w.from, w.to, today),
                total,
                changePct,
                buckets,
                average,
                bucket: w.bucket,
                slotCount: slots.length,
                slotLabels: slots.map((s) => s.label),
            },
            fxApproximate: cur.fxApproximate || prev.fxApproximate,
        };
    }
    async monthVsMonth(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const cur = (0, chart_period_util_1.monthWindowFor)(now, i.timezone, anchor, 0);
        const prev = (0, chart_period_util_1.monthWindowFor)(now, i.timezone, anchor, -1);
        const all = await this.loadRange(i.accountId, i.currency, prev.from, cur.to);
        if (all.empty)
            return { refusal: 'no_data' };
        const curLen = (0, chart_period_util_1.daysBetween)(cur.from, cur.to) + 1;
        const prevLen = (0, chart_period_util_1.daysBetween)(prev.from, prev.to) + 1;
        const dayOfMonth = Math.min(curLen, Math.max(1, (0, chart_period_util_1.daysBetween)(cur.from, today) + 1));
        const cumulative = (from, to, upTo) => {
            let run = 0;
            return [...(0, chart_aggregation_util_1.bucketByDay)(all.rows, all.refunds, from, to).values()]
                .slice(0, upTo)
                .map((v) => (run = round2(run + v)));
        };
        const currentCumulative = cumulative(cur.from, cur.to, dayOfMonth);
        const previousCumulative = cumulative(prev.from, prev.to, prevLen);
        if (currentCumulative.every((v) => v === 0) && previousCumulative.every((v) => v === 0)) {
            return { refusal: 'no_data' };
        }
        const monthLabel = (w) => new Intl.DateTimeFormat((0, app_locale_1.toIntlLocale)(i.lang), { month: 'long', timeZone: 'UTC' }).format(utcDate(this.midpoint(w)));
        return {
            data: {
                kind: 'month_vs_month',
                currentLabel: monthLabel(cur),
                previousLabel: monthLabel(prev),
                currentCumulative,
                previousCumulative,
                dayOfMonth,
                currentTotal: currentCumulative[currentCumulative.length - 1] ?? 0,
                previousToSameDay: previousCumulative[Math.min(dayOfMonth, prevLen) - 1] ?? 0,
            },
            fxApproximate: all.fxApproximate,
        };
    }
    async byCategory(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const w = (0, chart_period_util_1.resolveWindow)(i.req, new Date(), i.timezone, anchor);
        const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to);
        if (cur.empty)
            return { refusal: 'no_data' };
        const byId = await this.loadCategoryIndex(i.accountId);
        const totals = (0, chart_aggregation_util_1.totalsByParentCategory)(cur.rows, cur.refunds, (id) => byId.get(id)?.parentId ?? null);
        const total = Math.max(0, round2([...totals.values()].reduce((s, v) => s + v, 0)));
        if (total <= 0)
            return { refusal: 'no_data' };
        const rows = (0, chart_aggregation_util_1.topWithOther)(totals, (id) => this.categoryName(i.lang, byId, id), (0, chart_labels_1.chartLabel)(i.lang, 'other'), 6);
        if (rows.length === 0)
            return { refusal: 'no_data' };
        return {
            data: {
                kind: 'by_category',
                title: this.periodTitle(i.lang, i.req, w.from, w.to, (0, chart_period_util_1.todayKey)(new Date(), i.timezone)),
                total,
                rows,
            },
            fxApproximate: cur.fxApproximate,
        };
    }
    async loadIncomes(accountId, currency, from, to) {
        const raw = await this.prisma.income.findMany({
            where: {
                accountId,
                isDeleted: false,
                ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                ...refund_netting_1.EXCLUDE_REFUND_INCOME,
                date: { gte: utcDate(from), lte: utcDate(to) },
            },
            select: { amount: true, currencyCode: true, date: true },
        });
        const rows = raw.map((r) => ({
            amount: Number(r.amount),
            currencyCode: r.currencyCode,
            date: r.date,
        }));
        if (rows.length === 0)
            return { rows, fxApproximate: false, empty: true };
        const rates = rows.some((r) => r.currencyCode !== currency)
            ? await (0, fx_1.getRatesSafe)(this.exchangeRates, currency)
            : null;
        const c = (0, chart_aggregation_util_1.convertRows)(rows, currency, rates);
        return { rows: c.rows, fxApproximate: c.fxApproximate, empty: false };
    }
    async incomeVsExpense(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const wins = [-5, -4, -3, -2, -1, 0].map((d) => (0, chart_period_util_1.monthWindowFor)(now, i.timezone, anchor, d));
        const to = wins[5].to < today ? wins[5].to : today;
        const [exp, incomes, firstExpense, firstIncome] = await Promise.all([
            this.loadRange(i.accountId, i.currency, wins[0].from, to),
            this.loadIncomes(i.accountId, i.currency, wins[0].from, to),
            this.prisma.expense.findFirst({
                where: {
                    accountId: i.accountId,
                    isDeleted: false,
                    isPlanned: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                },
                orderBy: { date: 'asc' },
                select: { date: true },
            }),
            this.prisma.income.findFirst({
                where: {
                    accountId: i.accountId,
                    isDeleted: false,
                    ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                    ...refund_netting_1.EXCLUDE_REFUND_INCOME,
                },
                orderBy: { date: 'asc' },
                select: { date: true },
            }),
        ]);
        if (exp.empty && incomes.empty)
            return { refusal: 'no_data' };
        const firstDates = [firstExpense?.date, firstIncome?.date]
            .filter((d) => !!d)
            .map((d) => d.toISOString().slice(0, 10))
            .sort();
        const history = firstDates[0] ?? wins[0].from;
        const totals = (0, chart_aggregation_util_1.monthlyIncomeExpense)(exp.rows, exp.refunds, incomes.rows, wins);
        const fmt = new Intl.DateTimeFormat((0, app_locale_1.toIntlLocale)(i.lang), { month: 'short', timeZone: 'UTC' });
        const months = wins
            .map((w, idx) => ({
            label: fmt.format(utcDate(this.midpoint(w))),
            income: totals[idx].income,
            expense: Math.max(0, totals[idx].expense),
            net: round2(totals[idx].income - totals[idx].expense),
            end: w.to,
        }))
            .filter((m) => m.end >= history)
            .map(({ end: _end, ...m }) => m);
        if (months.every((m) => m.income === 0 && m.expense === 0 && m.net === 0))
            return { refusal: 'no_data' };
        return {
            data: {
                kind: 'income_vs_expense',
                months,
                net: round2(months.reduce((s, m) => s + m.net, 0)),
            },
            fxApproximate: exp.fxApproximate || incomes.fxApproximate,
        };
    }
    async topMerchants(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const w = (0, chart_period_util_1.resolveWindow)(i.req, now, i.timezone, anchor);
        const cur = await this.loadRange(i.accountId, i.currency, w.from, w.to, true);
        if (cur.empty)
            return { refusal: 'no_data' };
        const { groups, noMerchantAmount } = (0, chart_aggregation_util_1.groupMerchantTotals)(cur.rows);
        const totals = new Map(groups.map((g) => [g.key, g.amount]));
        const label = new Map(groups.map((g) => [g.key, g.merchant]));
        const rows = (0, chart_aggregation_util_1.topWithOther)(totals, (key) => label.get(key) ?? (0, chart_labels_1.chartLabel)(i.lang, 'unnamed'), (0, chart_labels_1.chartLabel)(i.lang, 'other'), 6);
        const total = round2(rows.reduce((s, r) => s + r.amount, 0));
        if (rows.length === 0 || total <= 0)
            return { refusal: 'no_data' };
        return {
            data: {
                kind: 'top_merchants',
                title: this.periodTitle(i.lang, i.req, w.from, w.to, (0, chart_period_util_1.todayKey)(now, i.timezone)),
                total,
                rows,
                noMerchantAmount,
            },
            fxApproximate: cur.fxApproximate,
        };
    }
    async spendingCalendar(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const req = {
            type: 'spending_calendar',
            period: i.req.period === 'last_month' ? 'last_month' : 'this_month',
        };
        const w = (0, chart_period_util_1.resolveWindow)(req, now, i.timezone, anchor);
        const elapsedEnd = today < w.to ? today : w.to;
        if (elapsedEnd < w.from)
            return { refusal: 'no_data' };
        const cur = await this.loadRange(i.accountId, i.currency, w.from, elapsedEnd);
        if (cur.empty)
            return { refusal: 'no_data' };
        const daily = (0, chart_aggregation_util_1.bucketByDay)(cur.rows, cur.refunds, w.from, elapsedEnd);
        const total = Math.max(0, round2(sumMap(daily)));
        if (total <= 0)
            return { refusal: 'no_data' };
        const perWeekday = new Array(7).fill(0);
        const occurrences = new Array(7).fill(0);
        let topDayAmount = 0;
        for (const [k, v] of daily) {
            const spend = Math.max(0, v);
            const wd = (new Date(utcDate(k)).getUTCDay() + 6) % 7;
            perWeekday[wd] += spend;
            occurrences[wd] += 1;
            topDayAmount = Math.max(topDayAmount, spend);
        }
        const avgOf = (d) => (occurrences[d] > 0 ? perWeekday[d] / occurrences[d] : 0);
        let topWeekday = 0;
        for (let d = 1; d < 7; d++)
            if (avgOf(d) > avgOf(topWeekday))
                topWeekday = d;
        const weeks = [];
        for (let m = (0, chart_period_util_1.mondayOf)(w.from); m <= w.to; m = (0, chart_period_util_1.addDays)(m, 7)) {
            const week = [];
            for (let d = 0; d < 7; d++) {
                const k = (0, chart_period_util_1.addDays)(m, d);
                week.push(k < w.from || k > w.to
                    ? null
                    : {
                        day: Number(k.slice(8, 10)),
                        amount: k <= elapsedEnd ? Math.max(0, daily.get(k) ?? 0) : null,
                    });
            }
            weeks.push(week);
        }
        const locale = (0, app_locale_1.toIntlLocale)(i.lang);
        const weekdayOf = (style, d) => new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(utcDate((0, chart_period_util_1.addDays)('2024-01-01', d)));
        return {
            data: {
                kind: 'spending_calendar',
                title: this.periodTitle(i.lang, req, w.from, w.to, today),
                total,
                weekdayLabels: [0, 1, 2, 3, 4, 5, 6].map((d) => weekdayOf('short', d)),
                topWeekday,
                topWeekdayName: weekdayOf('long', topWeekday),
                topDayAmount: round2(topDayAmount),
                weeks,
            },
            fxApproximate: cur.fxApproximate,
        };
    }
    async categoryTrends(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const wins = [-5, -4, -3, -2, -1, 0].map((d) => (0, chart_period_util_1.monthWindowFor)(now, i.timezone, anchor, d));
        const to = wins[5].to < today ? wins[5].to : today;
        const all = await this.loadRange(i.accountId, i.currency, wins[0].from, to);
        if (all.empty)
            return { refusal: 'no_data' };
        const firstDay = [...all.rows, ...all.refunds].map((r) => (0, chart_aggregation_util_1.dayKeyOf)(r.date)).sort()[0];
        if (!firstDay)
            return { refusal: 'no_data' };
        const drawn = wins.filter((w) => w.to >= firstDay);
        if (drawn.length < 2)
            return { refusal: 'no_data' };
        const byId = await this.loadCategoryIndex(i.accountId);
        const within = (d, w) => {
            const k = (0, chart_aggregation_util_1.dayKeyOf)(d);
            return k >= w.from && k <= w.to;
        };
        const perMonth = drawn.map((w) => (0, chart_aggregation_util_1.totalsByParentCategory)(all.rows.filter((r) => within(r.date, w)), all.refunds.filter((r) => within(r.date, w)), (id) => byId.get(id)?.parentId ?? null));
        const elapsedDays = (0, chart_period_util_1.daysBetween)(wins[5].from, to) + 1;
        const parentOf = (id) => byId.get(id)?.parentId ?? null;
        const earlierToDate = drawn.slice(0, -1).map((w) => {
            const cut = (0, chart_period_util_1.addDays)(w.from, elapsedDays - 1);
            const end = cut < w.to ? cut : w.to;
            return (0, chart_aggregation_util_1.totalsByParentCategory)(all.rows.filter((r) => (0, chart_aggregation_util_1.dayKeyOf)(r.date) >= w.from && (0, chart_aggregation_util_1.dayKeyOf)(r.date) <= end), all.refunds.filter((r) => (0, chart_aggregation_util_1.dayKeyOf)(r.date) >= w.from && (0, chart_aggregation_util_1.dayKeyOf)(r.date) <= end), parentOf);
        });
        const sums = new Map();
        for (const m of perMonth)
            for (const [k, v] of m)
                sums.set(k, (sums.get(k) ?? 0) + v);
        const ranked = [...sums.entries()]
            .filter(([, v]) => v > 0)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6);
        if (ranked.length === 0)
            return { refusal: 'no_data' };
        const rows = ranked.map(([id]) => {
            const points = perMonth.map((m) => round2(m.get(id) ?? 0));
            const latest = Math.max(0, points[points.length - 1]);
            const avg = earlierToDate.reduce((s, m) => s + Math.max(0, m.get(id) ?? 0), 0) / earlierToDate.length;
            return {
                name: this.categoryName(i.lang, byId, id),
                points,
                latest,
                changePct: avg > 0 ? Math.round(((latest - avg) / avg) * 100) : null,
            };
        });
        const total = Math.max(0, round2(sumMap(perMonth[perMonth.length - 1])));
        const locale = (0, app_locale_1.toIntlLocale)(i.lang);
        const short = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
        const long = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
        return {
            data: {
                kind: 'category_trends',
                total,
                monthLabel: long.format(utcDate(this.midpoint(drawn[drawn.length - 1]))),
                monthLabels: drawn.map((w) => short.format(utcDate(this.midpoint(w)))),
                rows,
            },
            fxApproximate: all.fxApproximate,
        };
    }
    async upcomingCharges(i) {
        const [y, m, d] = (0, chart_period_util_1.todayKey)(new Date(), i.timezone).split('-').map(Number);
        const today = new Date(Date.UTC(y, m - 1, d));
        const horizon = new Date(Date.UTC(y, m - 1, d + UPCOMING_DAYS - 1));
        const { subscriptions: subs, recurring } = await (0, upcoming_obligations_1.loadUpcomingObligations)(this.prisma, i.accountId);
        const foreign = subs.some((s) => s.currencyCode !== i.currency) ||
            recurring.some((e) => e.currencyCode !== i.currency);
        const rates = foreign ? await (0, fx_1.getRatesSafe)(this.exchangeRates, i.currency) : null;
        let fxApproximate = false;
        const all = [];
        const push = (source, name, amount, currencyCode, dates) => {
            if (dates.length === 0)
                return;
            const rate = currencyCode === i.currency ? 1 : (0, fx_1.unitRate)(currencyCode, i.currency, rates);
            if (rate === null) {
                fxApproximate = true;
                return;
            }
            const converted = round2(rate === 1 ? Number(amount) : (0, fx_1.applyUnitRate)(Number(amount), rate));
            for (const date of dates) {
                const key = new Date(Math.round(date.getTime() / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
                all.push({
                    date: key,
                    dateLabel: this.shortDate(i.lang, key),
                    name: name ?? '',
                    amount: converted,
                    source,
                });
            }
        };
        for (const s of subs) {
            push('subscription', s.name, s.amount, s.currencyCode, (0, cash_flow_dates_1.subscriptionOccurrences)(new Date(s.nextRenewalDate), s.billingCycle, today, horizon));
        }
        for (const e of recurring) {
            push('recurring', e.description, e.amount, e.currencyCode, (0, cash_flow_dates_1.recurringOccurrences)(new Date(e.date), e.recurringPeriod, today, horizon));
        }
        if (all.length === 0)
            return { refusal: 'no_data' };
        all.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
        return {
            data: {
                kind: 'upcoming_charges',
                total: round2(all.reduce((s, r) => s + r.amount, 0)),
                rows: all.slice(0, MAX_UPCOMING_ROWS),
                moreCount: Math.max(0, all.length - MAX_UPCOMING_ROWS),
            },
            fxApproximate,
        };
    }
    async memberSplit(i) {
        const [account, members] = await Promise.all([
            this.prisma.account.findUnique({ where: { id: i.accountId }, select: { type: true } }),
            this.prisma.accountMember.findMany({
                where: { accountId: i.accountId },
                select: { userId: true, user: { select: { name: true } } },
            }),
        ]);
        const type = account?.type;
        if (!type || !SHARED_ACCOUNT_TYPES.has(type) || members.length < 2) {
            return { refusal: 'not_shared' };
        }
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const w = (0, chart_period_util_1.resolveWindow)(i.req, now, i.timezone, anchor);
        const today = (0, chart_period_util_1.todayKey)(now, i.timezone);
        const end = today >= w.from && today < w.to ? today : w.to;
        const cur = await this.loadRange(i.accountId, i.currency, w.from, end, false, true);
        if (cur.empty)
            return { refusal: 'no_data' };
        const memberIds = new Set(members.map((mb) => mb.userId));
        const names = new Map(members.map((mb) => [
            mb.userId,
            String(mb.user?.name ?? '').trim() || (0, chart_labels_1.chartLabel)(i.lang, 'unnamedDebt'),
        ]));
        const totals = new Map();
        for (const [id, v] of (0, chart_aggregation_util_1.totalsByMember)(cur.rows, cur.refunds)) {
            const key = id !== null && memberIds.has(id) ? id : null;
            totals.set(key, round2((totals.get(key) ?? 0) + v));
        }
        const rows = (0, chart_aggregation_util_1.topWithOther)(totals, (id) => (id !== null ? names.get(id) : undefined) ?? (0, chart_labels_1.chartLabel)(i.lang, 'unnamedMember'), (0, chart_labels_1.chartLabel)(i.lang, 'other'), 6);
        let netTotal = 0;
        for (const v of totals.values())
            netTotal += v;
        const total = Math.max(0, round2(netTotal));
        if (rows.length === 0 || total <= 0)
            return { refusal: 'no_data' };
        return {
            data: {
                kind: 'member_split',
                title: this.periodTitle(i.lang, i.req, w.from, w.to, today),
                total,
                rows,
            },
            fxApproximate: cur.fxApproximate,
        };
    }
    async goalsDebts(i) {
        const [goalRows, summary] = await Promise.all([
            this.prisma.savingsGoal.findMany({
                where: { accountId: i.accountId, status: 'active' },
                select: {
                    name: true,
                    targetAmount: true,
                    currentAmount: true,
                    currencyCode: true,
                    deadline: true,
                },
                orderBy: { deadline: 'asc' },
            }),
            this.debts.getDebtSummary(i.accountId),
        ]);
        const foreign = goalRows.some((g) => g.currencyCode !== i.currency) ||
            [...summary.lent, ...summary.borrowed].some((d) => d.currencyCode !== i.currency);
        const rates = foreign ? await (0, fx_1.getRatesSafe)(this.exchangeRates, i.currency) : null;
        let fxApproximate = false;
        const rateOf = (code) => {
            const r = code === i.currency ? 1 : (0, fx_1.unitRate)(code, i.currency, rates);
            if (r === null)
                fxApproximate = true;
            return r;
        };
        const conv = (n, r) => round2(r === 1 ? Number(n) : (0, fx_1.applyUnitRate)(Number(n), r));
        const goals = [];
        for (const g of goalRows) {
            const target = Number(g.targetAmount);
            const current = Number(g.currentAmount);
            const r = rateOf(g.currencyCode);
            if (r === null || !(target > 0))
                continue;
            goals.push({
                name: g.name,
                current: conv(current, r),
                target: conv(target, r),
                pct: Math.min(100, Math.max(0, Math.round((current / target) * 100))),
            });
        }
        let lentRemaining = 0;
        let borrowedRemaining = 0;
        const byContact = new Map();
        const open = (list, direction) => {
            for (const d of list) {
                if (!(Number(d.remainingAmount) > 0))
                    continue;
                const r = rateOf(d.currencyCode);
                if (r === null)
                    continue;
                const remaining = conv(d.remainingAmount, r);
                if (direction === 'lent')
                    lentRemaining += remaining;
                else
                    borrowedRemaining += remaining;
                const name = !d.contactName || d.contactName === 'Unknown' ? '' : String(d.contactName);
                const key = `${direction}:${name.trim().toLowerCase()}`;
                const prev = byContact.get(key);
                if (prev)
                    prev.remaining = round2(prev.remaining + remaining);
                else
                    byContact.set(key, {
                        name: name || (0, chart_labels_1.chartLabel)(i.lang, 'unnamedDebt'),
                        remaining,
                        direction,
                    });
            }
        };
        open(summary.lent, 'lent');
        open(summary.borrowed, 'borrowed');
        const top = [...byContact.values()].sort((a, b) => b.remaining - a.remaining).slice(0, 3);
        const debts = top.length > 0
            ? {
                lentRemaining: round2(lentRemaining),
                borrowedRemaining: round2(borrowedRemaining),
                top,
            }
            : null;
        if (goals.length === 0 && !debts)
            return { refusal: 'no_data' };
        return {
            data: { kind: 'goals_debts', goals: goals.slice(0, MAX_GOALS), debts },
            fxApproximate,
        };
    }
    async budgetsChart(i) {
        const anchor = await this.budgets.getAccountAnchorDay(i.accountId);
        const now = new Date();
        const list = await this.budgets.findAll(i.accountId, { isActive: true });
        if (list.length === 0)
            return { refusal: 'no_data' };
        const settled = await Promise.allSettled(list.map((b) => this.budgets.getProgress(i.accountId, b.id, anchor, now)));
        const warn = (0, fire_and_forget_1.logFireAndForget)(this.logger, 'ChartDataService.budgetProgress');
        const progress = settled.map((r) => {
            if (r.status === 'fulfilled')
                return r.value;
            warn(r.reason);
            return null;
        });
        const rates = list.some((b) => b.currencyCode !== i.currency)
            ? await (0, fx_1.getRatesSafe)(this.exchangeRates, i.currency)
            : null;
        let fxApproximate = false;
        const rows = [];
        list.forEach((b, idx) => {
            const p = progress[idx];
            if (!p)
                return;
            const rate = b.currencyCode === i.currency ? 1 : (0, fx_1.unitRate)(b.currencyCode, i.currency, rates);
            if (rate === null) {
                fxApproximate = true;
                return;
            }
            const conv = (n) => (rate === 1 ? Number(n) : (0, fx_1.applyUnitRate)(Number(n), rate));
            const start = new Date(p.periodStart).getTime();
            const end = new Date(p.periodEnd).getTime();
            const frac = end > start ? (now.getTime() - start) / (end - start) : 1;
            rows.push({
                name: b.name,
                spent: conv(p.spent),
                limit: conv(b.amount),
                projected: conv(p.projectedTotal ?? p.spent),
                elapsedFraction: Math.min(1, Math.max(0, frac)),
            });
        });
        if (rows.length === 0)
            return { refusal: 'no_data' };
        const used = (r) => (r.limit > 0 ? r.spent / r.limit : 0);
        rows.sort((a, b) => used(b) - used(a));
        return { data: { kind: 'budgets', rows: rows.slice(0, MAX_BUDGET_ROWS) }, fxApproximate };
    }
    async safeToSpendChart(i) {
        const s = await this.safeToSpend.compute(i.accountId, i.userId, i.currency);
        if (s.walletBalanceUnset)
            return { refusal: 'balance_unset' };
        const b = s.breakdown;
        return {
            data: {
                kind: 'safe_to_spend',
                wallet: b.walletBalance,
                obligations: round2(Math.max(0, b.upcomingSubscriptions) +
                    Math.max(0, b.upcomingRecurring) +
                    Math.max(0, b.goalContributions)),
                expectedIncome: b.expectedIncome,
                spendable: s.projectedAvailable,
                perDay: s.safeToSpendToday,
                daysLeft: s.daysRemaining,
            },
            fxApproximate: !!s.fxApproximate,
        };
    }
};
exports.ChartDataService = ChartDataService;
exports.ChartDataService = ChartDataService = ChartDataService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        budgets_service_1.BudgetsService,
        safe_to_spend_service_1.SafeToSpendService,
        exchange_rate_service_1.ExchangeRateService,
        debts_service_1.DebtsService])
], ChartDataService);
//# sourceMappingURL=chart-data.service.js.map