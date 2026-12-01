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
var ChartsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChartsService = exports.CHART_TIER = void 0;
exports.cachePeriod = cachePeriod;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const app_locale_1 = require("../../common/utils/app-locale");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const chart_data_service_1 = require("./chart-data.service");
const chart_render_service_1 = require("./chart-render.service");
const templates_1 = require("./templates");
const chart_labels_1 = require("./chart-labels");
const income_vs_expense_svg_1 = require("./templates/income-vs-expense.svg");
const PERIOD_IGNORED = [
    'month_vs_month',
    'safe_to_spend',
    'income_vs_expense',
    'category_trends',
    'upcoming_charges',
    'goals_debts',
];
function cachePeriod(req) {
    if (PERIOD_IGNORED.includes(req.type))
        return 'any';
    if (req.type === 'spending_calendar')
        return req.period === 'last_month' ? 'last_month' : 'this_month';
    return req.period;
}
exports.CHART_TIER = {
    spending_period: 'free',
    month_vs_month: 'pro',
    by_category: 'free',
    budgets: 'pro',
    safe_to_spend: 'pro',
    income_vs_expense: 'pro',
    top_merchants: 'pro',
    spending_calendar: 'pro',
    category_trends: 'pro',
    upcoming_charges: 'pro',
    member_split: 'pro',
    goals_debts: 'pro',
};
const CACHE_TTL_SEC = 600;
const RATE_WINDOW_MS = 600_000;
const RATE_MAX = 10;
const MAX_CUSTOM_DAYS = 731;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
function parseDay(s) {
    if (!s || !ISO_DAY.test(s))
        return null;
    const t = Date.parse(`${s}T00:00:00.000Z`);
    if (Number.isNaN(t))
        return null;
    return new Date(t).toISOString().slice(0, 10) === s ? t : null;
}
function validCustom(req) {
    const a = parseDay(req.startDate);
    const b = parseDay(req.endDate);
    if (a === null || b === null || a > b)
        return false;
    return (b - a) / 86_400_000 + 1 <= MAX_CUSTOM_DAYS;
}
function money(amount, currency, lang) {
    try {
        return new Intl.NumberFormat((0, app_locale_1.toIntlLocale)(lang), {
            style: 'currency',
            currency,
            maximumFractionDigits: 0,
        }).format(amount);
    }
    catch {
        return `${Math.round(amount)} ${currency}`;
    }
}
function captionFor(data, currency, lang) {
    const m = (n) => money(n, currency, lang);
    switch (data.kind) {
        case 'spending_period':
        case 'by_category':
        case 'top_merchants':
        case 'spending_calendar':
        case 'member_split':
            return `${data.title} · ${m(data.total)}`;
        case 'month_vs_month':
            return `${data.currentLabel} · ${m(data.currentTotal)}`;
        case 'budgets':
            return (0, chart_labels_1.chartLabel)(lang, 'budgetsTitle');
        case 'income_vs_expense':
            return `${(0, chart_labels_1.chartLabel)(lang, 'incomeVsExpenseTitle')} · ${(0, income_vs_expense_svg_1.signedAmount)(data.net, m)} · ${(0, chart_labels_1.chartNetPeriod)(lang, data.net >= 0, data.months.length)}`;
        case 'category_trends':
            return `${(0, chart_labels_1.chartLabel)(lang, 'trendsTitle')} · ${m(data.total)}`;
        case 'upcoming_charges':
            return `${(0, chart_labels_1.chartLabel)(lang, 'upcomingTitle')} · ${m(data.total)}`;
        case 'goals_debts':
            return (0, chart_labels_1.chartLabel)(lang, 'goalsDebtsTitle');
        case 'safe_to_spend':
            return `${(0, chart_labels_1.chartLabel)(lang, 'safeTitle')} · ${m(data.spendable)}`;
    }
}
let ChartsService = ChartsService_1 = class ChartsService {
    constructor(prisma, subscriptions, cache, chartData, renderer) {
        this.prisma = prisma;
        this.subscriptions = subscriptions;
        this.cache = cache;
        this.chartData = chartData;
        this.renderer = renderer;
        this.logger = new common_1.Logger(ChartsService_1.name);
    }
    async getChart(userId, accountId, req) {
        const sub = await this.subscriptions.getOrCreateSubscription(userId);
        const isPro = sub.tier === 'pro' || sub.tier === 'business';
        if (!isPro && (exports.CHART_TIER[req.type] === 'pro' || req.period === 'custom')) {
            return { ok: false, refusal: 'tier_required' };
        }
        if (req.period === 'custom' && !validCustom(req)) {
            return { ok: false, refusal: 'invalid_period' };
        }
        const [user, account] = await Promise.all([
            this.prisma.user.findUnique({
                where: { id: userId },
                select: { currencyCode: true, language: true, timezone: true },
            }),
            this.prisma.account.findFirst({ where: { id: accountId }, select: { encryptionTier: true } }),
        ]);
        if (!user || !account)
            return { ok: false, refusal: 'no_data' };
        const currency = user.currencyCode;
        const lang = user.language;
        const tz = user.timezone.replace(/:/g, '_');
        const keyPeriod = cachePeriod(req);
        const key = `chart:${accountId}:${currency}:${lang}:${tz}:${req.type}:${keyPeriod}` +
            (keyPeriod === 'custom' ? `:${req.startDate}:${req.endDate}` : '');
        const hit = await this.cache.get(key);
        if (hit) {
            try {
                const parsed = JSON.parse(hit);
                return { ok: true, png: Buffer.from(parsed.png, 'base64'), caption: parsed.caption };
            }
            catch {
                this.logger.warn(`Discarding unreadable chart cache entry ${key}`);
            }
        }
        try {
            const hits = await this.cache.incrementWindow(`chart-rl:${userId}`, RATE_WINDOW_MS);
            if (hits > RATE_MAX)
                return { ok: false, refusal: 'rate_limited' };
        }
        catch (e) {
            this.logger.warn(`Chart rate limiter unavailable, refusing: ${e.message}`);
            return { ok: false, refusal: 'rate_limited' };
        }
        const loaded = await this.chartData.load({
            accountId,
            userId,
            currency,
            lang,
            timezone: user.timezone,
            encryptionTier: account.encryptionTier,
            req,
        });
        if ('refusal' in loaded)
            return { ok: false, refusal: loaded.refusal };
        const svg = (0, templates_1.buildChartSvg)(loaded.data, {
            lang,
            currency,
            locale: lang,
            fxApproximate: loaded.fxApproximate,
        });
        const png = await this.renderer.renderPng(svg);
        const caption = captionFor(loaded.data, currency, lang).slice(0, 200);
        await this.cache.set(key, JSON.stringify({ png: png.toString('base64'), caption }), CACHE_TTL_SEC);
        return { ok: true, png, caption };
    }
};
exports.ChartsService = ChartsService;
exports.ChartsService = ChartsService = ChartsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        subscriptions_service_1.SubscriptionsService,
        cache_service_1.CacheService,
        chart_data_service_1.ChartDataService,
        chart_render_service_1.ChartRenderService])
], ChartsService);
//# sourceMappingURL=charts.service.js.map