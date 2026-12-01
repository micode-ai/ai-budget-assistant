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
var StoryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StoryService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
const budgets_service_1 = require("../budgets/budgets.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const translate_1 = require("../../common/utils/translate");
const response_mode_helper_1 = require("../ai/services/response-mode.helper");
const model_resolver_1 = require("../ai/services/model-resolver");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const story_blocks_util_1 = require("./story-blocks.util");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const app_locale_1 = require("../../common/utils/app-locale");
const fx_1 = require("../../common/utils/fx");
const expense_filters_1 = require("../../common/utils/expense-filters");
const financial_month_1 = require("../../common/utils/financial-month");
let StoryService = StoryService_1 = class StoryService {
    constructor(configService, prisma, budgetsService, subscriptionsService, exchangeRateService) {
        this.configService = configService;
        this.prisma = prisma;
        this.budgetsService = budgetsService;
        this.subscriptionsService = subscriptionsService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(StoryService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async getEncryptionTier(accountId) {
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
            select: { encryptionTier: true },
        });
        return account?.encryptionTier ?? 0;
    }
    async getSpendingStory(accountId, period, forceRegenerate = false, language, userId, month, year, baseCurrency = 'USD', anchorDay = null) {
        const encryptionTier = await this.getEncryptionTier(accountId);
        if (encryptionTier >= 2) {
            return {
                encryptionRestricted: true,
                story: {
                    id: '',
                    accountId,
                    periodLabel: '',
                    periodStart: new Date().toISOString(),
                    periodEnd: new Date().toISOString(),
                    blocks: [],
                    summary: 'Spending story is unavailable because this account uses full end-to-end encryption.',
                    generatedAt: new Date().toISOString(),
                },
                isStale: false,
            };
        }
        const now = new Date();
        const targetDate = (month != null && year != null)
            ? new Date(year, month - 1, anchorDay ? Math.min(anchorDay, new Date(year, month, 0).getDate()) : 15, 12)
            : now;
        const { periodStart, periodEnd, periodLabel } = this.computePeriod(targetDate, period, language, anchorDay);
        if (!forceRegenerate) {
            const cached = await this.prisma.spendingStory.findUnique({
                where: {
                    accountId_periodStart_periodEnd: {
                        accountId,
                        periodStart,
                        periodEnd,
                    },
                },
            });
            if (cached &&
                cached.expiresAt > now &&
                cached.periodLabel === periodLabel &&
                cached.currencyCode === baseCurrency) {
                return {
                    story: {
                        id: cached.id,
                        accountId: cached.accountId,
                        periodLabel: cached.periodLabel,
                        periodStart: cached.periodStart.toISOString(),
                        periodEnd: cached.periodEnd.toISOString(),
                        blocks: cached.blocks,
                        summary: cached.summary,
                        generatedAt: cached.createdAt.toISOString(),
                    },
                    isStale: false,
                };
            }
        }
        let responseMode = 'balanced';
        let aiModelPref;
        if (userId) {
            const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiResponseMode: true, aiModel: true } });
            responseMode = user?.aiResponseMode || 'balanced';
            aiModelPref = user?.aiModel ?? undefined;
        }
        const previousPeriodStart = period === 'month'
            ? (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(periodStart, -1, anchorDay), anchorDay).start
            : undefined;
        return this.generateStory(accountId, periodStart, periodEnd, periodLabel, language, encryptionTier, responseMode, userId, baseCurrency, aiModelPref, previousPeriodStart);
    }
    computePeriod(now, period, language, anchorDay = null) {
        const locale = (0, app_locale_1.toIntlLocale)(language || 'en');
        if (period === 'month') {
            if (anchorDay) {
                const { start, end } = (0, financial_month_1.financialMonth)(now, anchorDay);
                const monthName = start.toLocaleDateString(locale, { month: 'long' });
                const dayMonth = (d) => d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
                const periodLabel = `${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${start.getFullYear()} (${dayMonth(start)} – ${dayMonth(end)})`;
                return { periodStart: start, periodEnd: end, periodLabel };
            }
            const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
            const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            const monthName = now.toLocaleDateString(locale, { month: 'long' });
            const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);
            const periodLabel = `${capitalizedMonth} ${now.getFullYear()}`;
            return { periodStart, periodEnd, periodLabel };
        }
        const dayOfWeek = now.getDay();
        const monday = new Date(now);
        monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7));
        monday.setHours(0, 0, 0, 0);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);
        const periodLabel = monday.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        return { periodStart: monday, periodEnd: sunday, periodLabel };
    }
    async generateStory(accountId, periodStart, periodEnd, periodLabel, language, encryptionTier = 0, responseMode = 'balanced', userId, baseCurrency = 'USD', aiModelPref, previousStart) {
        const previousPeriodStart = previousStart ?? new Date(periodStart);
        if (!previousStart)
            previousPeriodStart.setMonth(previousPeriodStart.getMonth() - 1);
        const [currentExpenses, previousExpenses, incomes, budgets,] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: periodStart, lte: periodEnd } },
                include: { category: true },
                orderBy: { amount: 'desc' },
            }),
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: previousPeriodStart, lt: periodStart } },
                include: { category: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: periodStart, lte: periodEnd } },
            }),
            this.prisma.budget.findMany({
                where: { accountId, isActive: true, isDeleted: false },
            }),
        ]);
        const currencyCode = baseCurrency;
        const needsFx = currentExpenses.some((e) => e.currencyCode !== baseCurrency) ||
            previousExpenses.some((e) => e.currencyCode !== baseCurrency) ||
            incomes.some((i) => i.currencyCode !== baseCurrency) ||
            budgets.some((b) => b.currencyCode !== baseCurrency);
        const rates = needsFx ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency) : null;
        let fxApproximate = false;
        let fxConverted = false;
        const toBase = (amount, from) => {
            const converted = (0, fx_1.convertAmount)(amount, from, baseCurrency, rates);
            if (converted === null) {
                fxApproximate = true;
                return null;
            }
            if (from !== baseCurrency)
                fxConverted = true;
            return converted;
        };
        const currentConverted = [];
        for (const e of currentExpenses) {
            const amount = toBase(Number(e.amount), e.currencyCode);
            if (amount !== null)
                currentConverted.push({ row: e, amount });
        }
        currentConverted.sort((a, b) => b.amount - a.amount);
        const totalExpenses = currentConverted.reduce((s, e) => s + e.amount, 0);
        const totalPrevExpenses = previousExpenses.reduce((s, e) => {
            const amount = toBase(Number(e.amount), e.currencyCode);
            return amount === null ? s : s + amount;
        }, 0);
        const totalIncome = incomes.reduce((s, i) => {
            const amount = toBase(Number(i.amount), i.currencyCode);
            return amount === null ? s : s + amount;
        }, 0);
        const netSavings = totalIncome - totalExpenses;
        const byCategory = new Map();
        for (const { row: e, amount } of currentConverted) {
            const catId = e.categoryId || 'uncategorized';
            const catName = e.category?.name || (0, translate_1.translateUncategorized)(language);
            const cur = byCategory.get(catId) || { name: catName, amount: 0, count: 0, color: e.category?.color || undefined };
            byCategory.set(catId, {
                name: catName,
                amount: cur.amount + amount,
                count: cur.count + 1,
                color: cur.color,
            });
        }
        const categoryBreakdown = Array.from(byCategory.entries())
            .map(([id, d]) => ({ categoryId: id, name: d.name, amount: Math.round(d.amount * 100) / 100, count: d.count }))
            .sort((a, b) => b.amount - a.amount);
        const dailyTotals = [];
        const dailyMap = new Map();
        for (const { row: e, amount } of currentConverted) {
            const dk = e.date.toISOString().split('T')[0];
            dailyMap.set(dk, (dailyMap.get(dk) || 0) + amount);
        }
        for (const [date, amount] of Array.from(dailyMap.entries()).sort(([a], [b]) => a.localeCompare(b))) {
            dailyTotals.push({ date, amount: Math.round(amount * 100) / 100 });
        }
        const topExpenses = currentConverted.slice(0, 5).map(({ row: e, amount }) => ({
            description: encryptionTier >= 1 ? 'Expense' : (e.description || 'Expense'),
            amount,
            category: e.category?.name || (0, translate_1.translateUncategorized)(language),
            date: e.date.toISOString().split('T')[0],
        }));
        const anchorDay = await this.budgetsService.getAccountAnchorDay(accountId);
        const budgetData = [];
        for (const b of budgets) {
            try {
                const progress = await this.budgetsService.getProgress(accountId, b.id, anchorDay);
                const limit = toBase(Number(b.amount), b.currencyCode);
                const spent = toBase(progress.spent, b.currencyCode);
                if (limit === null || spent === null)
                    continue;
                budgetData.push({
                    name: b.name,
                    limit,
                    spent,
                    percentUsed: progress.percentageUsed,
                });
            }
            catch {
            }
        }
        const changeVsPrev = totalPrevExpenses > 0
            ? Math.round(((totalExpenses - totalPrevExpenses) / totalPrevExpenses) * 100)
            : 0;
        const languageName = StoryService_1.LANGUAGE_NAMES[language || 'en'] || 'English';
        const encryptionNotice = encryptionTier >= 1
            ? '\nNOTE: This account has text-level encryption. Expense descriptions and notes are encrypted and unavailable. Focus the story on amounts, categories, and numerical trends only. Do not reference specific expense descriptions.\n'
            : '';
        const responseModeInstruction = (0, response_mode_helper_1.getResponseModeInstruction)(responseMode);
        const prompt = `You are a personal finance storyteller. Create a narrative spending story for the period "${periodLabel}".
${encryptionNotice}
${responseModeInstruction}

IMPORTANT: Write ALL content in ${languageName}. This includes titles, descriptions, narrative text, metric labels, chart data labels (like category names, axis labels, legend entries), achievement texts, callout texts, and the summary. Everything the user will see must be in ${languageName}. Do NOT use English words like "Total", "Other", "Uncategorized" — translate them to ${languageName}.

EVERY amount below is already expressed in ${currencyCode} — write every amount in ${currencyCode}, never relabel it as another currency and never use a currency symbol that does not belong to ${currencyCode}.${fxConverted
            ? `\nAmounts originally recorded in other currencies were converted into ${currencyCode} at today's rate — mention once that converted figures are approximate.`
            : ''}${fxApproximate
            ? '\nA few amounts were left out because no exchange rate was available for their currency — mention once that the picture may be incomplete.'
            : ''}

Data:
- Currency: ${currencyCode}
- Total spent: ${totalExpenses.toFixed(2)}
- Total income: ${totalIncome.toFixed(2)}
- Net savings: ${netSavings.toFixed(2)}
- Change vs previous period: ${changeVsPrev}%
- Categories: ${JSON.stringify(categoryBreakdown.slice(0, 8))}
- Daily spending: ${JSON.stringify(dailyTotals)}
- Top expenses: ${JSON.stringify(topExpenses)}
- Budgets: ${JSON.stringify(budgetData)}

Create 6-10 story blocks. Each block has:
- type: one of "hero_metric", "narrative_text", "chart", "comparison", "callout", "achievement"
- order: sequential number starting at 1
- content: object with relevant fields

Block types:
1. hero_metric: { title, metrics: [{label, value, change}], tone }
2. narrative_text: { text, tone } - write engaging, friendly text like talking to a friend
3. chart: { title, chartConfig: {chartType: "bar"|"donut"|"line", title, data: [{label, value, color}]} }
4. comparison: { title, metrics: [{label, value, change}] }
5. callout: { title, text, icon, tone }
6. achievement: { title, text, icon, tone: "celebration" }

Tone values: "positive" | "neutral" | "warning" | "celebration"
Icons: use emoji strings like "🎯", "💰", "📊", "⚠️", "🏆", "💡"

Also provide a one-sentence summary.

Rules:
- Start with a hero_metric showing total spent
- Include at least one chart block
- Include achievements for good metrics (under budget, saving money, etc.)
- Include callouts for warnings (overspending, anomalies)
- Use real numbers from the data, do NOT fabricate
- Make the narrative personal and encouraging

Set fields that do not apply to a block's type to null.`;
        try {
            const completion = await this.openai.chat.completions.create({
                model: (0, model_resolver_1.resolveAiModel)(aiModelPref).model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.8,
                max_tokens: 3000,
                response_format: {
                    type: 'json_schema',
                    json_schema: { name: 'spending_story', strict: true, schema: story_blocks_util_1.STORY_RESPONSE_SCHEMA },
                },
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'story', completion.usage);
            if (userId) {
                const adjustedCost = 3.0 * (0, model_resolver_1.getAiCostMultiplier)(aiModelPref);
                await this.subscriptionsService.trackAiUsage(userId, 'story', adjustedCost, accountId);
            }
            const responseText = completion.choices[0]?.message?.content || '{"blocks":[],"summary":""}';
            let parsed;
            try {
                parsed = (0, story_blocks_util_1.stripNulls)(JSON.parse(responseText));
                if (!parsed.blocks)
                    parsed = { blocks: [], summary: '' };
            }
            catch {
                this.logger.warn('Failed to parse story response');
                parsed = { blocks: [], summary: '' };
            }
            parsed.blocks = (0, translate_1.localizeStoryBlocks)(parsed.blocks, language);
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const saved = await this.prisma.spendingStory.upsert({
                where: {
                    accountId_periodStart_periodEnd: {
                        accountId,
                        periodStart,
                        periodEnd,
                    },
                },
                create: {
                    accountId,
                    periodLabel,
                    periodStart,
                    periodEnd,
                    blocks: parsed.blocks,
                    summary: parsed.summary || '',
                    currencyCode,
                    expiresAt,
                },
                update: {
                    blocks: parsed.blocks,
                    summary: parsed.summary || '',
                    periodLabel,
                    currencyCode,
                    expiresAt,
                    createdAt: new Date(),
                },
            });
            return {
                story: {
                    id: saved.id,
                    accountId: saved.accountId,
                    periodLabel: saved.periodLabel,
                    periodStart: saved.periodStart.toISOString(),
                    periodEnd: saved.periodEnd.toISOString(),
                    blocks: saved.blocks,
                    summary: saved.summary,
                    generatedAt: saved.createdAt.toISOString(),
                },
                isStale: false,
                fxConverted,
                fxApproximate,
            };
        }
        catch (error) {
            this.logger.error(`Failed to generate story: ${error}`);
            return {
                story: {
                    id: '',
                    accountId,
                    periodLabel,
                    periodStart: periodStart.toISOString(),
                    periodEnd: periodEnd.toISOString(),
                    blocks: [],
                    summary: 'Unable to generate story at this time.',
                    generatedAt: new Date().toISOString(),
                },
                isStale: true,
            };
        }
    }
};
exports.StoryService = StoryService;
StoryService.LANGUAGE_NAMES = {
    en: 'English',
    ru: 'Russian',
    ua: 'Ukrainian',
    de: 'German',
    es: 'Spanish',
    fr: 'French',
    pl: 'Polish',
    pt: 'European Portuguese',
    br: 'Brazilian Portuguese',
};
exports.StoryService = StoryService = StoryService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        budgets_service_1.BudgetsService,
        usage_tracking_service_1.UsageTrackingService,
        exchange_rate_service_1.ExchangeRateService])
], StoryService);
//# sourceMappingURL=story.service.js.map