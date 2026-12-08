import type { DrillDownRequest, DrillDownResponse, AIInsightsResponse, StoryDashboardResponse, SafeToSpendResponse, CashFlowForecastResponse, BillsChecklistResponse, NeedsWantsResponse, WrappedResponse, InflationShieldResponse, SavingsKind, SavingsSummaryResponse, NetWorthResponse, ContextHintsResponse } from '@budget/shared-types';
import { httpClient } from './http-client';

export const analyticsApi = {
  /**
   * Context hints (`GET /insights/hints`): similar category pairs for this account and whether the
   * caller's other counted accounts moved money in `from..to` (inclusive local days). Sends the
   * account explicitly so the answer is for the account the caller asked about, which the response
   * echoes back as `accountId` (callers drop a mismatch).
   */
  getContextHints(accountId: string, params: { from: string; to: string; exclude: string[] }) {
    const ex = params.exclude.length ? `&exclude=${encodeURIComponent(params.exclude.join(','))}` : '';
    return httpClient.request<ContextHintsResponse>(
      `/insights/hints?from=${params.from}&to=${params.to}${ex}`,
      { headers: { 'X-Account-Id': accountId } },
    );
  },

  getAnalyticsSummary(startDate: string, endDate: string) {
    return httpClient.request<any>(`/analytics/summary?startDate=${startDate}&endDate=${endDate}`);
  },

  /**
   * The tappable "Discount savings"/"Deposits paid" drill-down behind
   * `SavingsDetailSheet` — same underlying columns/arithmetic the AI chat's
   * `get_discount_total`/`get_deposit_total` tools already answer from, now
   * a plain read (`docs/contracts/quick-insights-savings-drilldown.md`).
   */
  getSavingsDetail(kind: SavingsKind, startDate: string, endDate: string) {
    return httpClient.request<SavingsSummaryResponse>(
      `/analytics/savings-detail?kind=${kind}&startDate=${startDate}&endDate=${endDate}`,
    );
  },

  getAnalyticsTrends(startDate: string, endDate: string) {
    return httpClient.request<any>(`/analytics/trends?startDate=${startDate}&endDate=${endDate}`);
  },

  getAnalyticsItemBreakdown(startDate: string, endDate: string) {
    return httpClient.request<any[]>(`/analytics/items?startDate=${startDate}&endDate=${endDate}`);
  },

  getAnalyticsByTag(startDate: string, endDate: string) {
    return httpClient.request<any>(`/analytics/by-tag?startDate=${startDate}&endDate=${endDate}`);
  },

  getAnalyticsByProject() {
    return httpClient.request<any>('/analytics/by-project');
  },

  drillDown(request: DrillDownRequest) {
    return httpClient.request<DrillDownResponse>('/analytics/drill-down', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  getInsights() {
    return httpClient.request<{
      anomalies: {
        categoryId: string;
        categoryName: string;
        currentAmount: number;
        averageAmount: number;
        percentageChange: number;
        period: string;
      }[];
      predictions: {
        budgetId: string;
        budgetName: string;
        estimatedExhaustionDate?: string;
        dailyBurnRate: number;
        daysRemaining: number;
        projectedTotal: number;
        currencyCode: string;
      }[];
    }>('/insights');
  },

  getAIInsights(language?: string) {
    const params = language ? `?language=${language}` : '';
    return httpClient.request<AIInsightsResponse>(`/insights/ai-charts${params}`);
  },

  getSpendingStory(
    period: 'week' | 'month',
    forceRegenerate?: boolean,
    language?: string,
    month?: number,
    year?: number,
  ) {
    return httpClient.request<StoryDashboardResponse>('/insights/story', {
      method: 'POST',
      body: JSON.stringify({ period, forceRegenerate, language, month, year }),
    });
  },

  getFatFinderReport(language?: string, forceRegenerate?: boolean, month?: number, year?: number) {
    return httpClient.request<any>('/insights/fat-finder', {
      method: 'POST',
      body: JSON.stringify({ language, forceRegenerate, month, year }),
    });
  },

  getSafeToSpend() {
    return httpClient.request<SafeToSpendResponse>('/insights/safe-to-spend');
  },

  /** Net worth across every account the user belongs to (ABA-799); `exclude` = account ids switched off. */
  getNetWorth(exclude: string[] = []) {
    const q = exclude.length ? `?exclude=${encodeURIComponent(exclude.join(','))}` : '';
    return httpClient.request<NetWorthResponse>(`/net-worth${q}`);
  },

  getCashFlowForecast() {
    return httpClient.request<CashFlowForecastResponse>('/insights/cash-flow-forecast');
  },

  getNeedsWants(months = 6) {
    return httpClient.request<NeedsWantsResponse>(`/insights/needs-wants?months=${months}`);
  },

  getBillsChecklist() {
    return httpClient.request<BillsChecklistResponse>('/insights/bills-checklist');
  },

  getWrapped(year?: number, month?: number) {
    const q = [year ? `year=${year}` : '', month ? `month=${month}` : ''].filter(Boolean).join('&');
    const params = q ? `?${q}` : '';
    return httpClient.request<WrappedResponse>(`/insights/wrapped${params}`);
  },

  getInflationShield() {
    return httpClient.request<InflationShieldResponse>('/insights/inflation-shield');
  },
};
