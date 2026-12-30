import { computeBudgetPeriod } from '../budgets/budget-period.util';
import { resolvePeriodLimit } from '../../common/utils/budget-period-limit';
import { runRedacted } from '../../common/privacy/privacy-context';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { createOpenAi } from '../../common/utils/openai-client';
import { PrismaService } from '../../database/prisma.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { getResponseModeInstruction, AiResponseMode } from '../ai/services/response-mode.helper';
import { NO_REASONING, getAiCostMultiplier, resolveAiModel } from '../ai/services/model-resolver';
import { logCacheUsage } from '../ai/utils/log-cache-usage';
import { buildInsightsResponseSchema } from './insight-schema.util';
import { stripNulls } from './story-blocks.util';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { convertAmount, getRatesSafe } from '../../common/utils/fx';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';

@Injectable()
export class AiInsightsService {
  private readonly logger = new Logger(AiInsightsService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly subscriptionsService: UsageTrackingService,
    private readonly exchangeRateService: ExchangeRateService,
  ) {
    this.openai = createOpenAi(this.configService.get<string>('OPENAI_API_KEY'), 'chat');
  }

  /**
   * Get the encryption tier for an account (0=off, 1=text, 2=full).
   */
  private async getEncryptionTier(accountId: string): Promise<number> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    return account?.encryptionTier ?? 0;
  }

  private static readonly LANGUAGE_NAMES: Record<string, string> = {
    en: 'English',
    ru: 'Russian',
    ua: 'Ukrainian',
    de: 'German',
    es: 'Spanish',
    fr: 'French',
    pl: 'Polish',
    be: 'Belarusian',
    nl: 'Dutch',
    pt: 'European Portuguese',
    br: 'Brazilian Portuguese',
  };

  async getAIInsights(accountId: string, language?: string, userId?: string, baseCurrency = 'USD') {
    const encryptionTier = await this.getEncryptionTier(accountId);

    // Tier 2 (full encryption): amounts are encrypted, AI insights cannot be generated
    if (encryptionTier >= 2) {
      return {
        encryptionRestricted: true,
        insights: [],
        generatedAt: new Date().toISOString(),
        periodStart: new Date().toISOString(),
        periodEnd: new Date().toISOString(),
      };
    }

    // Check cache first
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // The table has no language or currency column, so both travel inside chartConfig;
    // rows without the marker are regenerated.
    const cacheKey = `${language || 'en'}:${baseCurrency}`;
    const rows = await this.prisma.generatedInsight.findMany({
      where: {
        accountId,
        isExpired: false,
        expiresAt: { gt: now },
        periodStart: currentMonthStart,
        periodEnd: currentMonthEnd,
      },
      orderBy: { createdAt: 'desc' },
    });
    const cached = rows.filter(
      (row) => (row.chartConfig as { cacheKey?: string } | null)?.cacheKey === cacheKey,
    );

    if (cached.length > 0) {
      return {
        insights: cached.map(this.mapInsightToResponse),
        generatedAt: cached[0].createdAt.toISOString(),
        periodStart: currentMonthStart.toISOString(),
        periodEnd: currentMonthEnd.toISOString(),
      };
    }

    // Fetch response mode
    let responseMode: AiResponseMode = 'balanced';
    let aiModelPref: string | undefined;
    if (userId) {
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiResponseMode: true, aiModel: true } });
      responseMode = (user?.aiResponseMode as AiResponseMode) || 'balanced';
      aiModelPref = user?.aiModel ?? undefined;
    }

    // Generate new insights — tracking happens inside after successful OpenAI call
    return runRedacted(() => this.generateInsights(accountId, currentMonthStart, currentMonthEnd, baseCurrency, cacheKey, language, encryptionTier, responseMode, userId, aiModelPref));
  }

  private async generateInsights(accountId: string, periodStart: Date, periodEnd: Date, baseCurrency: string, cacheKey: string, language?: string, encryptionTier = 0, responseMode: AiResponseMode = 'balanced', userId?: string, aiModelPref?: string) {
    // Gather financial data
    const threeMonthsAgo = new Date(periodStart.getFullYear(), periodStart.getMonth() - 3, 1);

    // Today's window of each budget, on the account's financial month.
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { monthAnchorDay: true } });
    const spendWhere = { accountId, isDeleted: false, isPlanned: false, ...EXCLUDE_SPLIT_RECEIVABLE };
    const [currentRows, previousRows, budgets] = await Promise.all([
      this.prisma.expense.findMany({
        where: { ...spendWhere, date: { gte: periodStart, lte: periodEnd } },
        select: { ...EXPENSE_NO_BLOB, category: true },
      }),
      this.prisma.expense.findMany({
        where: { ...spendWhere, date: { gte: threeMonthsAgo, lt: periodStart } },
        select: { ...EXPENSE_NO_BLOB, category: true },
      }),
      this.prisma.budget.findMany({
        where: { accountId, isActive: true, isDeleted: false },
        include: { periodOverrides: true },
      }),
    ]);

    // Every row in the caller's currency before anything is summed; one with no known rate is left out.
    const needsFx = [...currentRows, ...previousRows].some((e) => e.currencyCode !== baseCurrency);
    const rates = needsFx ? await getRatesSafe(this.exchangeRateService, baseCurrency) : null;
    let fxApproximate = false;
    const toBase = (rows: typeof currentRows) =>
      rows.flatMap((row) => {
        const amount = convertAmount(Number(row.amount), row.currencyCode, baseCurrency, rates);
        if (amount === null) {
          fxApproximate = true;
          return [];
        }
        return [{ ...row, amount }];
      });
    const currentExpenses = toBase(currentRows);
    const previousExpenses = toBase(previousRows);

    // Aggregate data for the prompt
    const currentByCategory = new Map<string, { amount: number; name: string; count: number }>();
    const dailyTotals = new Map<string, number>();

    for (const expense of currentExpenses) {
      const catId = expense.categoryId || 'uncategorized';
      const catName = expense.category?.name || 'Uncategorized';
      const current = currentByCategory.get(catId) || { amount: 0, name: catName, count: 0 };
      currentByCategory.set(catId, {
        amount: current.amount + expense.amount,
        name: catName,
        count: current.count + 1,
      });

      const dateKey = expense.date.toISOString().split('T')[0];
      dailyTotals.set(dateKey, (dailyTotals.get(dateKey) || 0) + expense.amount);
    }

    const prevByCategory = new Map<string, { total: number; months: Set<string> }>();
    for (const expense of previousExpenses) {
      const catId = expense.categoryId || 'uncategorized';
      const monthKey = `${expense.date.getFullYear()}-${expense.date.getMonth()}`;
      const current = prevByCategory.get(catId) || { total: 0, months: new Set<string>() };
      current.total += expense.amount;
      current.months.add(monthKey);
      prevByCategory.set(catId, current);
    }

    const totalCurrentSpending = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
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

    const budgetData = budgets.map((b: typeof budgets[number]) => {
      const window = computeBudgetPeriod(b, new Date(), account?.monthAnchorDay ?? null);
      return {
      name: b.name,
      amount: resolvePeriodLimit(b, window.periodStart, window.periodEnd),
      period: b.period,
      currencyCode: b.currencyCode,
      };
    });

    // Call GPT-4
    const languageName = AiInsightsService.LANGUAGE_NAMES[language || 'en'] || 'English';

    const encryptionNotice = encryptionTier >= 1
      ? '\nNOTE: This account has text-level encryption enabled. Expense descriptions and notes are encrypted and not available. Focus your analysis solely on numerical amounts and category totals.\n'
      : '';

    const responseModeInstruction = getResponseModeInstruction(responseMode);

    const prompt = `You are a financial analyst. Analyze this spending data and identify 3-5 interesting patterns or insights.
${encryptionNotice}
${responseModeInstruction}

IMPORTANT: Write ALL content in ${languageName}. This includes titles, descriptions, action suggestions, and chart labels. Everything the user will see must be in ${languageName}.

All spending amounts below are in ${baseCurrency}: write them in ${baseCurrency} and never relabel them as another currency. Each budget amount is in its own currencyCode.${
      fxApproximate ? '\nSome amounts were left out because no exchange rate was available for their currency; say that the picture may be incomplete.' : ''
    }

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
        model: resolveAiModel(aiModelPref).model,
        ...NO_REASONING,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_completion_tokens: 2000,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'ai_insights',
            strict: true,
            schema: buildInsightsResponseSchema(
              ['anomaly_spike', 'category_comparison', 'trend_change', 'budget_burndown', 'savings_opportunity'],
              ['bar', 'donut', 'line'],
            ) as unknown as Record<string, unknown>,
          },
        },
      });
      logCacheUsage(this.logger, 'insights', completion.usage);

      // Track AI usage only after successful OpenAI call
      if (userId) {
        const adjustedCost = 2.0 * getAiCostMultiplier(aiModelPref);
        await this.subscriptionsService.trackAiUsage(userId, 'insights', adjustedCost, accountId);
      }

      const responseText = completion.choices[0]?.message?.content || '{"insights":[]}';
      let parsedInsights: any[];

      try {
        const parsed = JSON.parse(responseText);
        parsedInsights = Array.isArray(parsed) ? parsed : (parsed.insights || []);
      } catch {
        this.logger.warn('Failed to parse AI insights response');
        parsedInsights = [];
      }

      // Save to database
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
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
              chartConfig: {
                ...(insight.chartConfig ? stripNulls(insight.chartConfig) : { chartType: 'bar', title: '', data: [] }),
                cacheKey,
              },
              actionSuggestion: insight.actionSuggestion,
              periodStart: periodStart,
              periodEnd: periodEnd,
              expiresAt,
            },
          });
          savedInsights.push(saved);
        } catch (e) {
          this.logger.warn(`Failed to save insight: ${e}`);
        }
      }

      return {
        insights: savedInsights.map(this.mapInsightToResponse),
        generatedAt: new Date().toISOString(),
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
      };
    } catch (error) {
      this.logger.error(`Failed to generate AI insights: ${error}`);
      return {
        insights: [],
        generatedAt: new Date().toISOString(),
        periodStart: periodStart.toISOString(),
        periodEnd: periodEnd.toISOString(),
      };
    }
  }

  private mapInsightToResponse(insight: any) {
    const { cacheKey: _cacheKey, ...chartConfig } = insight.chartConfig ?? {};
    return {
      id: insight.id,
      insightType: insight.insightType,
      title: insight.title,
      description: insight.description,
      severity: insight.severity,
      chartConfig,
      actionSuggestion: insight.actionSuggestion,
      generatedAt: insight.createdAt?.toISOString?.() || new Date().toISOString(),
    };
  }
}
