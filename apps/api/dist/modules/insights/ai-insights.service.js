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
var AiInsightsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiInsightsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const response_mode_helper_1 = require("../ai/services/response-mode.helper");
const model_resolver_1 = require("../ai/services/model-resolver");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const insight_schema_util_1 = require("./insight-schema.util");
const story_blocks_util_1 = require("./story-blocks.util");
let AiInsightsService = AiInsightsService_1 = class AiInsightsService {
    constructor(configService, prisma, subscriptionsService) {
        this.configService = configService;
        this.prisma = prisma;
        this.subscriptionsService = subscriptionsService;
        this.logger = new common_1.Logger(AiInsightsService_1.name);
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
    async getAIInsights(accountId, language, userId) {
        const encryptionTier = await this.getEncryptionTier(accountId);
        if (encryptionTier >= 2) {
            return {
                encryptionRestricted: true,
                insights: [],
                generatedAt: new Date().toISOString(),
                periodStart: new Date().toISOString(),
                periodEnd: new Date().toISOString(),
            };
        }
        const now = new Date();
        const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const cached = await this.prisma.generatedInsight.findMany({
            where: {
                accountId,
                isExpired: false,
                expiresAt: { gt: now },
                periodStart: currentMonthStart,
                periodEnd: currentMonthEnd,
            },
            orderBy: { createdAt: 'desc' },
        });
        if (cached.length > 0) {
            return {
                insights: cached.map(this.mapInsightToResponse),
                generatedAt: cached[0].createdAt.toISOString(),
                periodStart: currentMonthStart.toISOString(),
                periodEnd: currentMonthEnd.toISOString(),
            };
        }
        let responseMode = 'balanced';
        let aiModelPref;
        if (userId) {
            const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiResponseMode: true, aiModel: true } });
            responseMode = user?.aiResponseMode || 'balanced';
            aiModelPref = user?.aiModel ?? undefined;
        }
        return this.generateInsights(accountId, currentMonthStart, currentMonthEnd, language, encryptionTier, responseMode, userId, aiModelPref);
    }
    async generateInsights(accountId, periodStart, periodEnd, language, encryptionTier = 0, responseMode = 'balanced', userId, aiModelPref) {
        const threeMonthsAgo = new Date(periodStart.getFullYear(), periodStart.getMonth() - 3, 1);
        const [currentExpenses, previousExpenses, budgets] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, date: { gte: periodStart, lte: periodEnd } },
                include: { category: true },
            }),
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, date: { gte: threeMonthsAgo, lt: periodStart } },
                include: { category: true },
            }),
            this.prisma.budget.findMany({
                where: { accountId, isActive: true, isDeleted: false },
            }),
        ]);
        const currentByCategory = new Map();
        const dailyTotals = new Map();
        for (const expense of currentExpenses) {
            const catId = expense.categoryId || 'uncategorized';
            const catName = expense.category?.name || 'Uncategorized';
            const current = currentByCategory.get(catId) || { amount: 0, name: catName, count: 0 };
            currentByCategory.set(catId, {
                amount: current.amount + Number(expense.amount),
                name: catName,
                count: current.count + 1,
            });
            const dateKey = expense.date.toISOString().split('T')[0];
            dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + Number(expense.amount));
        }
        const prevByCategory = new Map();
        for (const expense of previousExpenses) {
            const catId = expense.categoryId || 'uncategorized';
            const monthKey = `${expense.date.getFullYear()}-${expense.date.getMonth()}`;
            const current = prevByCategory.get(catId) || { total: 0, months: new Set() };
            current.total += Number(expense.amount);
            current.months.add(monthKey);
            prevByCategory.set(catId, current);
        }
        const totalCurrentSpending = currentExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const categoryBreakdown = Array.from(currentByCategory.entries())
            .map(([id, data]) => {
            const prev = prevByCategory.get(id);
            const avgPrev = prev ? prev.total / Math.max(prev.months.size, 1) : 0;
            return {
                categoryId: id,
                name: data.name,
                currentAmount: data.amount,
                previousAvg: avgPrev,
                changePercent: avgPrev > 0 ? ((data.amount - avgPrev) / avgPrev) * 100 : 0,
                transactionCount: data.count,
            };
        })
            .sort((a, b) => b.currentAmount - a.currentAmount);
        const dailyData = Array.from(dailyTotals.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, amount]) => ({ date, amount: Math.round(amount * 100) / 100 }));
        const budgetData = budgets.map((b) => ({
            name: b.name,
            amount: Number(b.amount),
            period: b.period,
            currencyCode: b.currencyCode,
        }));
        const languageName = AiInsightsService_1.LANGUAGE_NAMES[language || 'en'] || 'English';
        const encryptionNotice = encryptionTier >= 1
            ? '\nNOTE: This account has text-level encryption enabled. Expense descriptions and notes are encrypted and not available. Focus your analysis solely on numerical amounts and category totals.\n'
            : '';
        const responseModeInstruction = (0, response_mode_helper_1.getResponseModeInstruction)(responseMode);
        const prompt = `You are a financial analyst. Analyze this spending data and identify 3-5 interesting patterns or insights.
${encryptionNotice}
${responseModeInstruction}

IMPORTANT: Write ALL content in ${languageName}. This includes titles, descriptions, action suggestions, and chart labels. Everything the user will see must be in ${languageName}.

Current month spending data:
- Total: ${totalCurrentSpending.toFixed(2)}
- Categories: ${JSON.stringify(categoryBreakdown.slice(0, 10))}
- Daily spending: ${JSON.stringify(dailyData)}
- Active budgets: ${JSON.stringify(budgetData)}

For each insight, return a JSON object with:
- insightType: one of "anomaly_spike", "category_comparison", "trend_change", "budget_burndown", "savings_opportunity"
- title: short headline (max 60 chars)
- description: 1-2 sentence explanation
- severity: "info" | "warning" | "critical"
- chartConfig: { chartType: "bar"|"donut"|"line", title: string, data: [{label: string, value: number, color: string or null}] }
- actionSuggestion: what the user should do (1 sentence)

Provide the insights in the "insights" array.`;
        try {
            const completion = await this.openai.chat.completions.create({
                model: (0, model_resolver_1.resolveAiModel)(aiModelPref).model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.7,
                max_tokens: 2000,
                response_format: {
                    type: 'json_schema',
                    json_schema: {
                        name: 'ai_insights',
                        strict: true,
                        schema: (0, insight_schema_util_1.buildInsightsResponseSchema)(['anomaly_spike', 'category_comparison', 'trend_change', 'budget_burndown', 'savings_opportunity'], ['bar', 'donut', 'line']),
                    },
                },
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'insights', completion.usage);
            if (userId) {
                const adjustedCost = 2.0 * (0, model_resolver_1.getAiCostMultiplier)(aiModelPref);
                await this.subscriptionsService.trackAiUsage(userId, 'insights', adjustedCost, accountId);
            }
            const responseText = completion.choices[0]?.message?.content || '{"insights":[]}';
            let parsedInsights;
            try {
                const parsed = JSON.parse(responseText);
                parsedInsights = Array.isArray(parsed) ? parsed : (parsed.insights || []);
            }
            catch {
                this.logger.warn('Failed to parse AI insights response');
                parsedInsights = [];
            }
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const savedInsights = [];
            for (const insight of parsedInsights.slice(0, 5)) {
                try {
                    const saved = await this.prisma.generatedInsight.create({
                        data: {
                            accountId,
                            insightType: insight.insightType || 'trend_change',
                            title: insight.title || 'Insight',
                            description: insight.description || '',
                            severity: insight.severity || 'info',
                            chartConfig: insight.chartConfig ? (0, story_blocks_util_1.stripNulls)(insight.chartConfig) : { chartType: 'bar', title: '', data: [] },
                            actionSuggestion: insight.actionSuggestion,
                            periodStart: periodStart,
                            periodEnd: periodEnd,
                            expiresAt,
                        },
                    });
                    savedInsights.push(saved);
                }
                catch (e) {
                    this.logger.warn(`Failed to save insight: ${e}`);
                }
            }
            return {
                insights: savedInsights.map(this.mapInsightToResponse),
                generatedAt: new Date().toISOString(),
                periodStart: periodStart.toISOString(),
                periodEnd: periodEnd.toISOString(),
            };
        }
        catch (error) {
            this.logger.error(`Failed to generate AI insights: ${error}`);
            return {
                insights: [],
                generatedAt: new Date().toISOString(),
                periodStart: periodStart.toISOString(),
                periodEnd: periodEnd.toISOString(),
            };
        }
    }
    mapInsightToResponse(insight) {
        return {
            id: insight.id,
            insightType: insight.insightType,
            title: insight.title,
            description: insight.description,
            severity: insight.severity,
            chartConfig: insight.chartConfig,
            actionSuggestion: insight.actionSuggestion,
            generatedAt: insight.createdAt?.toISOString?.() || new Date().toISOString(),
        };
    }
};
exports.AiInsightsService = AiInsightsService;
AiInsightsService.LANGUAGE_NAMES = {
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
exports.AiInsightsService = AiInsightsService = AiInsightsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        usage_tracking_service_1.UsageTrackingService])
], AiInsightsService);
//# sourceMappingURL=ai-insights.service.js.map