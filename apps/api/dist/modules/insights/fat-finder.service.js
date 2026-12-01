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
var FatFinderService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.FatFinderService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const response_mode_helper_1 = require("../ai/services/response-mode.helper");
const model_resolver_1 = require("../ai/services/model-resolver");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const fat_finder_util_1 = require("./fat-finder.util");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const fx_1 = require("../../common/utils/fx");
const financial_month_1 = require("../../common/utils/financial-month");
let FatFinderService = FatFinderService_1 = class FatFinderService {
    constructor(configService, prisma, subscriptionsService, exchangeRateService) {
        this.configService = configService;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.exchangeRateService = exchangeRateService;
        this.logger = new common_1.Logger(FatFinderService_1.name);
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
    async generateReport(accountId, language, forceRegenerate = false, userId, month, year, baseCurrency = 'USD', anchorDay = null) {
        const encryptionTier = await this.getEncryptionTier(accountId);
        if (encryptionTier >= 2) {
            return {
                encryptionRestricted: true,
                report: {
                    id: '',
                    accountId,
                    periodStart: new Date().toISOString(),
                    periodEnd: new Date().toISOString(),
                    findings: [],
                    totalPotentialSavings: 0,
                    currencyCode: baseCurrency,
                    generatedAt: new Date().toISOString(),
                },
                isStale: false,
            };
        }
        const now = new Date();
        const targetDate = month != null
            ? new Date(year ?? now.getFullYear(), month - 1, anchorDay ? Math.min(anchorDay, new Date(year ?? now.getFullYear(), month, 0).getDate()) : 15, 12)
            : now;
        const window = (0, financial_month_1.financialMonth)(targetDate, anchorDay);
        const currentMonthStart = window.start;
        const currentMonthEnd = new Date(window.end.getFullYear(), window.end.getMonth(), window.end.getDate());
        if (!forceRegenerate) {
            const cached = await this.prisma.fatFinderReport.findUnique({
                where: {
                    accountId_periodStart_periodEnd: {
                        accountId,
                        periodStart: currentMonthStart,
                        periodEnd: currentMonthEnd,
                    },
                },
            });
            if (cached && cached.expiresAt > now && cached.currencyCode === baseCurrency) {
                return {
                    report: this.mapReport(cached),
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
        const threeMonthsAgo = (0, financial_month_1.financialMonth)((0, financial_month_1.shiftFinancialMonth)(currentMonthStart, -3, anchorDay), anchorDay).start;
        const expenses = await this.prisma.expense.findMany({
            where: { accountId, isDeleted: false, date: { gte: threeMonthsAgo, lte: currentMonthEnd } },
            include: { category: true, expenseTags: { include: { tag: true } } },
            orderBy: { date: 'desc' },
        });
        const emptyReport = (fxApproximate) => ({
            report: {
                id: '',
                accountId,
                periodStart: currentMonthStart.toISOString(),
                periodEnd: currentMonthEnd.toISOString(),
                findings: [],
                totalPotentialSavings: 0,
                currencyCode: baseCurrency,
                generatedAt: now.toISOString(),
            },
            isStale: false,
            fxApproximate,
        });
        if (expenses.length === 0) {
            return emptyReport(false);
        }
        const needsFx = expenses.some(e => e.currencyCode !== baseCurrency);
        const rates = needsFx ? await (0, fx_1.getRatesSafe)(this.exchangeRateService, baseCurrency) : null;
        let fxApproximate = false;
        let fxConverted = false;
        const analysis = [];
        for (const e of expenses) {
            const native = Number(e.amount);
            const converted = (0, fx_1.convertAmount)(native, e.currencyCode, baseCurrency, rates);
            if (converted === null) {
                fxApproximate = true;
                continue;
            }
            if (e.currencyCode !== baseCurrency)
                fxConverted = true;
            analysis.push({
                description: e.description || 'Expense',
                amount: converted,
                date: e.date,
                category: e.category?.name || 'Uncategorized',
            });
        }
        if (analysis.length === 0) {
            return emptyReport(fxApproximate);
        }
        const currentMonthExpenses = analysis.filter(e => e.date >= currentMonthStart);
        const previousExpenses = analysis.filter(e => e.date < currentMonthStart);
        const currencyCode = baseCurrency;
        const descriptionCounts = new Map();
        for (const e of analysis) {
            const key = e.description.toLowerCase().trim();
            if (!key)
                continue;
            const existing = descriptionCounts.get(key) || { count: 0, amounts: [], dates: [] };
            existing.count++;
            existing.amounts.push(e.amount);
            existing.dates.push(e.date);
            descriptionCounts.set(key, existing);
        }
        const possibleSubscriptions = Array.from(descriptionCounts.entries())
            .filter(([, data]) => {
            if (data.count < 2)
                return false;
            const amounts = data.amounts;
            const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
            const isConsistentAmount = amounts.every(a => Math.abs(a - avgAmount) / avgAmount < 0.15);
            return isConsistentAmount;
        })
            .map(([desc, data]) => ({
            description: desc,
            avgAmount: data.amounts.reduce((a, b) => a + b, 0) / data.amounts.length,
            count: data.count,
        }))
            .slice(0, 10);
        const avgTransaction = analysis.reduce((sum, e) => sum + e.amount, 0) / analysis.length;
        const largeExpenses = currentMonthExpenses
            .filter(e => e.amount > avgTransaction * 2)
            .map(e => ({
            description: e.description,
            amount: e.amount,
            date: e.date.toISOString().split('T')[0],
            category: e.category,
        }))
            .slice(0, 10);
        const monthsOfPrevData = Math.max(1, Math.ceil((currentMonthStart.getTime() - threeMonthsAgo.getTime()) / (30 * 24 * 60 * 60 * 1000)));
        const prevCategoryTotals = new Map();
        for (const e of previousExpenses) {
            prevCategoryTotals.set(e.category, (prevCategoryTotals.get(e.category) || 0) + e.amount);
        }
        const currCategoryTotals = new Map();
        for (const e of currentMonthExpenses) {
            currCategoryTotals.set(e.category, (currCategoryTotals.get(e.category) || 0) + e.amount);
        }
        const categoryTrends = Array.from(currCategoryTotals.entries())
            .map(([name, current]) => {
            const prevAvg = (prevCategoryTotals.get(name) || 0) / monthsOfPrevData;
            const change = prevAvg > 0 ? ((current - prevAvg) / prevAvg) * 100 : 0;
            return { name, current: Math.round(current * 100) / 100, prevMonthlyAvg: Math.round(prevAvg * 100) / 100, changePercent: Math.round(change) };
        })
            .sort((a, b) => b.changePercent - a.changePercent);
        const expensesByCategory = new Map();
        for (const e of currentMonthExpenses) {
            const items = expensesByCategory.get(e.category) || [];
            items.push({ description: e.description, amount: e.amount, date: e.date.toISOString().split('T')[0] });
            expensesByCategory.set(e.category, items);
        }
        const totalCurrentMonth = currentMonthExpenses.reduce((s, e) => s + e.amount, 0);
        const avgMonthly = analysis.reduce((s, e) => s + e.amount, 0) / Math.max(1, Math.ceil((now.getTime() - threeMonthsAgo.getTime()) / (30 * 24 * 60 * 60 * 1000)));
        const languageName = FatFinderService_1.LANGUAGE_NAMES[language || 'en'] || 'English';
        const responseModeInstruction = (0, response_mode_helper_1.getResponseModeInstruction)(responseMode);
        const encryptionNotice = encryptionTier >= 1
            ? '\nNOTE: This account has text-level encryption. Expense descriptions are encrypted. Focus on amounts and categories only.\n'
            : '';
        const currencyNotice = [
            `IMPORTANT: EVERY amount below is already expressed in ${currencyCode}. Write every amount you output in ${currencyCode} too — never relabel it as another currency and never use a currency symbol that does not belong to ${currencyCode}.`,
            fxConverted
                ? `Amounts originally recorded in other currencies were converted into ${currencyCode} at today's rate — note once that converted figures are approximate.`
                : '',
            fxApproximate
                ? 'A few expenses were left out because no exchange rate was available for their currency — note once that the audit may be incomplete.'
                : '',
        ]
            .filter(Boolean)
            .join('\n');
        const prompt = `You are a personal finance advisor doing a monthly spending audit.
${encryptionNotice}
${responseModeInstruction}

IMPORTANT: Write ALL content in ${languageName}.
${currencyNotice}

Analysis period: ${currentMonthStart.toISOString().split('T')[0]} to ${currentMonthEnd.toISOString().split('T')[0]}
Total spent this month: ${totalCurrentMonth.toFixed(2)} ${currencyCode}
Average monthly (last 3mo): ${avgMonthly.toFixed(2)} ${currencyCode}

Detected patterns:
- Possible subscriptions: ${JSON.stringify(possibleSubscriptions)}
- Large expenses (>2x avg): ${JSON.stringify(largeExpenses)}
- Category trends: ${JSON.stringify(categoryTrends.slice(0, 8))}

Full expense list (grouped by category, current month only):
${JSON.stringify(Object.fromEntries(expensesByCategory))}

Find 3-7 opportunities to save money. For each finding provide:
1. type: one of subscription, recurring_splurge, large_one_off, category_excess, service_overuse
2. title: short headline (max 60 chars)
3. description: 1-2 sentences with specific amounts
4. currentMonthly: what the user currently spends per month on this
5. suggestedMonthly: recommended monthly amount (between 0 and currentMonthly)
6. actionSuggestion: 1 actionable sentence
7. relatedExpenses: up to 5 items with {description, amount, date}

Do not compute savings, severity or totals; they are calculated separately.`;
        try {
            const completion = await this.openai.chat.completions.create({
                model: (0, model_resolver_1.resolveAiModel)(aiModelPref).model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.7,
                max_tokens: 3000,
                response_format: {
                    type: 'json_schema',
                    json_schema: {
                        name: 'fat_finder_findings',
                        strict: true,
                        schema: {
                            type: 'object',
                            properties: {
                                findings: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            type: { type: 'string', enum: [...fat_finder_util_1.FAT_FINDER_FINDING_TYPES] },
                                            title: { type: 'string' },
                                            description: { type: 'string' },
                                            currentMonthly: { type: 'number' },
                                            suggestedMonthly: { type: 'number' },
                                            actionSuggestion: { type: 'string' },
                                            relatedExpenses: {
                                                type: 'array',
                                                items: {
                                                    type: 'object',
                                                    properties: {
                                                        description: { type: 'string' },
                                                        amount: { type: 'number' },
                                                        date: { type: 'string' },
                                                    },
                                                    required: ['description', 'amount', 'date'],
                                                    additionalProperties: false,
                                                },
                                            },
                                        },
                                        required: [
                                            'type',
                                            'title',
                                            'description',
                                            'currentMonthly',
                                            'suggestedMonthly',
                                            'actionSuggestion',
                                            'relatedExpenses',
                                        ],
                                        additionalProperties: false,
                                    },
                                },
                            },
                            required: ['findings'],
                            additionalProperties: false,
                        },
                    },
                },
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'fat-finder', completion.usage);
            if (userId) {
                const adjustedCost = 3.0 * (0, model_resolver_1.getAiCostMultiplier)(aiModelPref);
                await this.subscriptionsService.trackAiUsage(userId, 'fat_finder', adjustedCost, accountId);
            }
            const responseText = completion.choices[0]?.message?.content || '{"findings":[],"totalPotentialSavings":0}';
            let parsed;
            try {
                parsed = JSON.parse(responseText);
            }
            catch {
                this.logger.warn('Failed to parse fat finder response');
                parsed = { findings: [], totalPotentialSavings: 0 };
            }
            const normalized = (0, fat_finder_util_1.normalizeFatFinderFindings)(parsed.findings, totalCurrentMonth, 7);
            const findings = normalized.findings.map((f, i) => ({
                id: `ff-${Date.now()}-${i}`,
                ...f,
            }));
            const totalPotentialSavings = normalized.totalPotentialSavings;
            const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            const saved = await this.prisma.fatFinderReport.upsert({
                where: {
                    accountId_periodStart_periodEnd: {
                        accountId,
                        periodStart: currentMonthStart,
                        periodEnd: currentMonthEnd,
                    },
                },
                update: {
                    findings: findings,
                    totalSavings: totalPotentialSavings,
                    currencyCode,
                    expiresAt,
                },
                create: {
                    accountId,
                    periodStart: currentMonthStart,
                    periodEnd: currentMonthEnd,
                    findings: findings,
                    totalSavings: totalPotentialSavings,
                    currencyCode,
                    expiresAt,
                },
            });
            return {
                report: this.mapReport(saved),
                isStale: false,
                fxConverted,
                fxApproximate,
            };
        }
        catch (error) {
            this.logger.error(`Failed to generate fat finder report: ${error}`);
            return {
                report: {
                    id: '',
                    accountId,
                    periodStart: currentMonthStart.toISOString(),
                    periodEnd: currentMonthEnd.toISOString(),
                    findings: [],
                    totalPotentialSavings: 0,
                    currencyCode,
                    generatedAt: now.toISOString(),
                },
                isStale: false,
                fxConverted,
                fxApproximate,
            };
        }
    }
    mapReport(report) {
        return {
            id: report.id,
            accountId: report.accountId,
            periodStart: report.periodStart?.toISOString?.() || report.periodStart,
            periodEnd: report.periodEnd?.toISOString?.() || report.periodEnd,
            findings: report.findings || [],
            totalPotentialSavings: Number(report.totalSavings),
            currencyCode: report.currencyCode,
            generatedAt: report.createdAt?.toISOString?.() || new Date().toISOString(),
        };
    }
};
exports.FatFinderService = FatFinderService;
FatFinderService.LANGUAGE_NAMES = {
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
exports.FatFinderService = FatFinderService = FatFinderService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService,
        exchange_rate_service_1.ExchangeRateService])
], FatFinderService);
//# sourceMappingURL=fat-finder.service.js.map