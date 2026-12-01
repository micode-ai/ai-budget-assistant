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
var InvestmentInsightsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvestmentInsightsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
const investments_service_1 = require("./investments.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const model_resolver_1 = require("../ai/services/model-resolver");
const log_cache_usage_1 = require("../ai/utils/log-cache-usage");
const insight_schema_util_1 = require("../insights/insight-schema.util");
const story_blocks_util_1 = require("../insights/story-blocks.util");
let InvestmentInsightsService = InvestmentInsightsService_1 = class InvestmentInsightsService {
    constructor(configService, prisma, investmentsService, subscriptionsService) {
        this.configService = configService;
        this.prisma = prisma;
        this.investmentsService = investmentsService;
        this.subscriptionsService = subscriptionsService;
        this.logger = new common_1.Logger(InvestmentInsightsService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async getInvestmentInsights(accountId, language, userId) {
        const now = new Date();
        const cached = await this.prisma.generatedInsight.findMany({
            where: {
                accountId,
                isExpired: false,
                expiresAt: { gt: now },
                insightType: { in: InvestmentInsightsService_1.INSIGHT_TYPES },
            },
            orderBy: { createdAt: 'desc' },
        });
        if (cached.length > 0) {
            return {
                insights: cached.map(this.mapInsightToResponse),
                generatedAt: cached[0].createdAt.toISOString(),
                portfolioSnapshotAt: cached[0].createdAt.toISOString(),
            };
        }
        return this.generateInsights(accountId, language, userId);
    }
    async generateInsights(accountId, language, userId) {
        const [summaryResult, analyticsResult, transactions] = await Promise.all([
            this.investmentsService.getPortfolioSummary(accountId),
            this.investmentsService.getPortfolioAnalytics(accountId, {
                period: 'month',
                benchmark: 'SPY',
            }),
            this.investmentsService.getTransactions(accountId),
        ]);
        const { summary } = summaryResult;
        const { performance, allocation, topGainers, topLosers } = analyticsResult;
        if (summary.holdings.length === 0) {
            return {
                insights: [],
                generatedAt: new Date().toISOString(),
                portfolioSnapshotAt: new Date().toISOString(),
            };
        }
        const maxAllocation = Math.max(...summary.holdings.map((h) => h.allocationPercent));
        const maxTypeAllocation = Math.max(...allocation.map((a) => a.percentage));
        const assetTypeCount = allocation.length;
        const totalFees = transactions.reduce((sum, tx) => sum + Number(tx.fee || 0), 0);
        const feePercentage = summary.totalInvested > 0
            ? (totalFees / summary.totalInvested) * 100
            : 0;
        let portfolioReturn = 0;
        let benchmarkReturn = 0;
        if (performance.values.length >= 2) {
            const startValue = performance.values[0];
            const endValue = performance.values[performance.values.length - 1];
            portfolioReturn =
                startValue > 0 ? ((endValue - startValue) / startValue) * 100 : 0;
        }
        if (performance.benchmarkValues && performance.benchmarkValues.length > 0) {
            benchmarkReturn =
                performance.benchmarkValues[performance.benchmarkValues.length - 1];
        }
        const languageName = InvestmentInsightsService_1.LANGUAGE_NAMES[language || 'en'] || 'English';
        const holdingsData = summary.holdings.map((h) => ({
            symbol: h.symbol,
            name: h.name,
            type: h.assetType,
            quantity: h.quantity,
            avgCost: h.averageCostBasis,
            currentPrice: h.currentPrice,
            marketValue: h.marketValue,
            invested: h.totalInvested,
            pnl: h.pnl,
            pnlPercent: h.pnlPercent,
            allocation: h.allocationPercent,
        }));
        const prompt = `You are an investment portfolio analyst. Analyze this portfolio data and identify 3-5 meaningful investment insights.

IMPORTANT: Write ALL content in ${languageName}. This includes titles, descriptions, action suggestions, chart labels, and metric names. Everything the user will see must be in ${languageName}.

Portfolio Summary:
- Total Portfolio Value: ${summary.totalValue.toFixed(2)} USD
- Total Invested: ${summary.totalInvested.toFixed(2)} USD
- Overall P&L: ${summary.totalPnL.toFixed(2)} (${summary.totalPnLPercent.toFixed(2)}%)
- Holdings Count: ${summary.holdings.length}

Holdings Data:
${JSON.stringify(holdingsData, null, 2)}

Allocation by Asset Type:
${JSON.stringify(allocation, null, 2)}

Portfolio Metrics:
- Max Single Asset Allocation: ${maxAllocation.toFixed(1)}%
- Max Asset Type Allocation: ${maxTypeAllocation.toFixed(1)}%
- Number of Asset Types: ${assetTypeCount}
- Total Fees Paid: ${totalFees.toFixed(2)} (${feePercentage.toFixed(2)}% of invested)
- Portfolio Return (1M): ${portfolioReturn.toFixed(2)}%
- Benchmark (SPY) Return (1M): ${benchmarkReturn.toFixed(2)}%

Top Gainers: ${JSON.stringify(topGainers)}
Top Losers: ${JSON.stringify(topLosers)}

For each insight, return a JSON object with:
- insightType: one of ${JSON.stringify(InvestmentInsightsService_1.INSIGHT_TYPES)}
- title: short headline (max 60 chars)
- description: 1-2 sentence explanation with specific data from the portfolio
- severity: "info" | "warning" | "critical"
- chartConfig: { chartType: "bar"|"donut"|"line"|"grouped_bar", title: string, data: [{label: string, value: number, color: string or null}] }
- actionSuggestion: specific actionable advice (1-2 sentences)

Severity Guidelines:
- critical: Concentration >40% single asset, position down >30%, severe imbalance (>70% one type)
- warning: Concentration 25-40%, position down 15-30%, moderate imbalance (50-70%)
- info: Opportunities, positive trends, educational insights, diversification suggestions

Chart Type Guidelines:
- concentration_risk: use "donut" showing allocation percentages
- sector_imbalance: use "bar" showing allocation by asset type
- underperformer/overperformer: use "bar" showing P&L percentages
- benchmark_deviation: use "grouped_bar" comparing portfolio vs benchmark
- diversification_gap: use "donut" showing current allocation
- cost_basis_alert: use "bar" showing unrealized P&L
- fee_impact: use "donut" showing fees vs net investment

Provide the insights in the "insights" array.`;
        let aiModelPref;
        if (userId) {
            const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
            aiModelPref = u?.aiModel ?? undefined;
        }
        try {
            const completion = await this.openai.chat.completions.create({
                model: (0, model_resolver_1.resolveAiModel)(aiModelPref).model,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.7,
                max_tokens: 2500,
                response_format: {
                    type: 'json_schema',
                    json_schema: {
                        name: 'investment_insights',
                        strict: true,
                        schema: (0, insight_schema_util_1.buildInsightsResponseSchema)(InvestmentInsightsService_1.INSIGHT_TYPES, ['bar', 'donut', 'line', 'grouped_bar']),
                    },
                },
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'investment-insights', completion.usage);
            if (userId) {
                const adjustedCost = 2.5 * (0, model_resolver_1.getAiCostMultiplier)(aiModelPref);
                await this.subscriptionsService.trackAiUsage(userId, 'investment_insights', adjustedCost, accountId);
            }
            const responseText = completion.choices[0]?.message?.content || '{"insights":[]}';
            let parsedInsights;
            try {
                const parsed = JSON.parse(responseText);
                parsedInsights = Array.isArray(parsed)
                    ? parsed
                    : parsed.insights || [];
            }
            catch {
                this.logger.warn('Failed to parse investment AI insights response');
                parsedInsights = [];
            }
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            const now = new Date();
            const savedInsights = [];
            for (const insight of parsedInsights.slice(0, 5)) {
                try {
                    const insightType = InvestmentInsightsService_1.INSIGHT_TYPES.includes(insight.insightType)
                        ? insight.insightType
                        : 'concentration_risk';
                    const saved = await this.prisma.generatedInsight.create({
                        data: {
                            accountId,
                            insightType,
                            title: insight.title || 'Investment Insight',
                            description: insight.description || '',
                            severity: insight.severity || 'info',
                            chartConfig: (insight.chartConfig ? (0, story_blocks_util_1.stripNulls)(insight.chartConfig) : null) || {
                                chartType: 'bar',
                                title: '',
                                data: [],
                            },
                            actionSuggestion: insight.actionSuggestion,
                            periodStart: now,
                            periodEnd: now,
                            expiresAt,
                        },
                    });
                    savedInsights.push(saved);
                }
                catch (e) {
                    this.logger.warn(`Failed to save investment insight: ${e}`);
                }
            }
            return {
                insights: savedInsights.map(this.mapInsightToResponse),
                generatedAt: now.toISOString(),
                portfolioSnapshotAt: now.toISOString(),
            };
        }
        catch (error) {
            this.logger.error(`Failed to generate investment AI insights: ${error}`);
            return {
                insights: [],
                generatedAt: new Date().toISOString(),
                portfolioSnapshotAt: new Date().toISOString(),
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
exports.InvestmentInsightsService = InvestmentInsightsService;
InvestmentInsightsService.LANGUAGE_NAMES = {
    en: 'English',
    ru: 'Russian',
    ua: 'Ukrainian',
    de: 'German',
    es: 'Spanish',
    fr: 'French',
    pl: 'Polish',
    pt: 'European Portuguese',
    br: 'Brazilian Portuguese',
    be: 'Belarusian',
};
InvestmentInsightsService.INSIGHT_TYPES = [
    'concentration_risk',
    'sector_imbalance',
    'underperformer',
    'overperformer',
    'benchmark_deviation',
    'diversification_gap',
    'cost_basis_alert',
    'fee_impact',
];
exports.InvestmentInsightsService = InvestmentInsightsService = InvestmentInsightsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        investments_service_1.InvestmentsService,
        usage_tracking_service_1.UsageTrackingService])
], InvestmentInsightsService);
//# sourceMappingURL=investment-insights.service.js.map