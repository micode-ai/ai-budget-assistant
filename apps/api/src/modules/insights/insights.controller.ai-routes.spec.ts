import { InsightsController } from './insights.controller';

// The task of "which AI sub-service is called for which route" is NOT owned by
// InsightsService (it has no dependency on AiInsightsService / StoryService /
// FatFinderService — see insights.service.spec.ts's header note); it is owned by
// InsightsController, which dispatches each route directly to its own service.
// This spec mirrors the existing insights.controller.shield.spec.ts convention
// (direct instantiation, positional constructor args, unused deps as `undefined`).

function buildController(overrides: {
  insightsService?: any;
  aiInsightsService?: any;
  storyService?: any;
  fatFinderService?: any;
}) {
  const insightsService = overrides.insightsService ?? { getInsights: jest.fn() };
  const aiInsightsService = overrides.aiInsightsService ?? { getAIInsights: jest.fn() };
  const storyService = overrides.storyService ?? { getSpendingStory: jest.fn() };
  const fatFinderService = overrides.fatFinderService ?? { generateReport: jest.fn() };

  const ctrl = new InsightsController(
    insightsService,
    aiInsightsService,
    storyService,
    fatFinderService,
    undefined as any, // safeToSpendService — not exercised here
    undefined as any, // wrappedService — not exercised here
    undefined as any, // inflationShieldService — not exercised here
    undefined as any, // realSalaryService — not exercised here
    undefined as any, // realSalaryBriefPdf — not exercised here
    undefined as any, // cashFlowForecastService — not exercised here
    undefined as any, // contextHintsService — not exercised here
    undefined as any, // billsChecklistService — not exercised here
    undefined as any, // needsWantsService — not exercised here
  );

  return { ctrl, insightsService, aiInsightsService, storyService, fatFinderService };
}

describe('InsightsController — AI route dispatch', () => {
  const req: any = { accountId: 'acc-1', user: { id: 'user-1', currencyCode: 'USD' } };

  it('GET /insights dispatches to InsightsService.getInsights only', async () => {
    const { ctrl, insightsService, aiInsightsService, storyService, fatFinderService } = buildController({
      insightsService: { getInsights: jest.fn().mockResolvedValue({ anomalies: [], predictions: [] }) },
    });
    const res = await ctrl.getInsights(req);
    expect(insightsService.getInsights).toHaveBeenCalledWith('acc-1', 'USD');
    expect(res).toEqual({ anomalies: [], predictions: [] });
    expect(aiInsightsService.getAIInsights).not.toHaveBeenCalled();
    expect(storyService.getSpendingStory).not.toHaveBeenCalled();
    expect(fatFinderService.generateReport).not.toHaveBeenCalled();
  });

  it('GET /insights/ai-charts dispatches to AiInsightsService.getAIInsights with accountId/language/userId', async () => {
    const { ctrl, aiInsightsService } = buildController({
      aiInsightsService: { getAIInsights: jest.fn().mockResolvedValue({ insights: [] }) },
    });
    const res = await ctrl.getAICharts(req, 'pl');
    expect(aiInsightsService.getAIInsights).toHaveBeenCalledWith('acc-1', 'pl', 'user-1', 'USD');
    expect(res).toEqual({ insights: [] });
  });

  it('POST /insights/story dispatches to StoryService.getSpendingStory, defaulting period to "month"', async () => {
    const { ctrl, storyService } = buildController({
      storyService: { getSpendingStory: jest.fn().mockResolvedValue({ story: {}, isStale: false }) },
    });
    await ctrl.getSpendingStory(req, { period: undefined as any, forceRegenerate: true, language: 'ru', month: 7, year: 2026 });
    expect(storyService.getSpendingStory).toHaveBeenCalledWith('acc-1', 'month', true, 'ru', 'user-1', 7, 2026, 'USD', null);
  });

  // ABA-387: the story is narrated in the caller's display currency, never in the
  // currency of whichever expense row happened to be largest.
  it('POST /insights/story forwards the user display currency', async () => {
    const { ctrl, storyService } = buildController({
      storyService: { getSpendingStory: jest.fn().mockResolvedValue({ story: {}, isStale: false }) },
    });
    const plReq: any = { accountId: 'acc-1', user: { id: 'user-1', currencyCode: 'PLN' } };
    await ctrl.getSpendingStory(plReq, { period: 'month' });
    expect(storyService.getSpendingStory).toHaveBeenCalledWith('acc-1', 'month', undefined, undefined, 'user-1', undefined, undefined, 'PLN', null);
  });

  it('POST /insights/story passes through an explicit period', async () => {
    const { ctrl, storyService } = buildController({
      storyService: { getSpendingStory: jest.fn().mockResolvedValue({ story: {}, isStale: false }) },
    });
    await ctrl.getSpendingStory(req, { period: 'week', forceRegenerate: false, language: 'en' });
    expect(storyService.getSpendingStory).toHaveBeenCalledWith('acc-1', 'week', false, 'en', 'user-1', undefined, undefined, 'USD', null);
  });

  it('POST /insights/story forwards the account financial-month anchor (ABA-781)', async () => {
    const { ctrl, storyService } = buildController({
      storyService: { getSpendingStory: jest.fn().mockResolvedValue({ story: {}, isStale: false }) },
    });
    const anchoredReq: any = { accountId: 'acc-1', monthAnchorDay: 10, user: { id: 'user-1', currencyCode: 'PLN' } };
    await ctrl.getSpendingStory(anchoredReq, { period: 'month', month: 10, year: 2026 });
    expect(storyService.getSpendingStory).toHaveBeenCalledWith('acc-1', 'month', undefined, undefined, 'user-1', 10, 2026, 'PLN', 10);
  });

  it('POST /insights/fat-finder dispatches to FatFinderService.generateReport', async () => {
    const { ctrl, fatFinderService } = buildController({
      fatFinderService: { generateReport: jest.fn().mockResolvedValue({ report: {}, isStale: false }) },
    });
    await ctrl.getFatFinderReport(req, { forceRegenerate: true, language: 'de', month: 3, year: 2025 });
    expect(fatFinderService.generateReport).toHaveBeenCalledWith('acc-1', 'de', true, 'user-1', 3, 2025, 'USD', null);
  });

  // ABA-386: the audit must be labelled in the caller's display currency, never in the
  // currency of whichever expense row happened to be newest.
  it('POST /insights/fat-finder forwards the user display currency', async () => {
    const { ctrl, fatFinderService } = buildController({
      fatFinderService: { generateReport: jest.fn().mockResolvedValue({ report: {}, isStale: false }) },
    });
    const plReq: any = { accountId: 'acc-1', user: { id: 'user-1', currencyCode: 'PLN' }, monthAnchorDay: 10 };
    await ctrl.getFatFinderReport(plReq, {});
    expect(fatFinderService.generateReport).toHaveBeenCalledWith('acc-1', undefined, undefined, 'user-1', undefined, undefined, 'PLN', 10);
  });

  it('routes are independent — calling one AI route never touches the others', async () => {
    const { ctrl, aiInsightsService, storyService, fatFinderService } = buildController({
      fatFinderService: { generateReport: jest.fn().mockResolvedValue({ report: {}, isStale: false }) },
    });
    await ctrl.getFatFinderReport(req, {});
    expect(aiInsightsService.getAIInsights).not.toHaveBeenCalled();
    expect(storyService.getSpendingStory).not.toHaveBeenCalled();
    expect(fatFinderService.generateReport).toHaveBeenCalled();
  });
});
