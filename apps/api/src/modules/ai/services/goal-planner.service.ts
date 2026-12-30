import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import OpenAI from 'openai';
import { createOpenAi } from '../../../common/utils/openai-client';
import { PrismaService } from '../../../database/prisma.service';
import { getResponseModeInstruction, AiResponseMode } from './response-mode.helper';
import { NO_REASONING, resolveAiModel } from './model-resolver';
import { sanitizeForPrompt } from '../utils/sanitize';
import { logCacheUsage } from '../utils/log-cache-usage';
import { computeGoalPlan, mergeGoalPlan, GoalPlanNarrative } from './goal-plan.util';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../../common/utils/expense-filters';
import { EXPENSE_NO_BLOB } from '../../../common/utils/expense-select';

@Injectable()
export class GoalPlannerService {
  private readonly logger = new Logger(GoalPlannerService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.openai = createOpenAi(this.configService.get<string>('OPENAI_API_KEY'), 'chat');
  }

  async createGoal(accountId: string, userId: string, dto: { name: string; targetAmount: number; currencyCode: string; deadline: string }) {
    const goal = await this.prisma.savingsGoal.create({
      data: {
        accountId,
        userId,
        name: dto.name,
        targetAmount: dto.targetAmount,
        currencyCode: dto.currencyCode,
        deadline: new Date(dto.deadline),
      },
    });

    // Auto-generate plan
    const plan = await this.generatePlan(accountId, goal.id, userId);
    return plan;
  }

  async generatePlan(accountId: string, goalId: string, userId?: string) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });

    if (!goal) {
      throw new NotFoundException('Goal not found');
    }

    // Fetch response mode and language
    let responseMode: AiResponseMode = 'balanced';
    let userLanguage = 'en';
    let aiModelPref: string | undefined;
    const resolvedUserId = userId || goal.userId;
    if (resolvedUserId) {
      const user = await this.prisma.user.findUnique({
        where: { id: resolvedUserId },
        select: { aiResponseMode: true, language: true, aiModel: true }
      });
      responseMode = (user?.aiResponseMode as AiResponseMode) || 'balanced';
      userLanguage = user?.language || 'en';
      aiModelPref = user?.aiModel ?? undefined;
    }

    // Gather 3 months of financial data
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

    const [expenses, incomes] = await Promise.all([
      this.prisma.expense.findMany({
        where: { accountId, isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE, date: { gte: threeMonthsAgo } },
        select: { ...EXPENSE_NO_BLOB, category: true },
      }),
      this.prisma.income.findMany({
        where: { accountId, isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE, date: { gte: threeMonthsAgo } },
      }),
    ]);

    // Calculate averages
    const monthsOfData = Math.max(1, Math.ceil((now.getTime() - threeMonthsAgo.getTime()) / (30 * 24 * 60 * 60 * 1000)));
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const totalIncome = incomes.reduce((sum, i) => sum + Number(i.amount), 0);
    const avgMonthlyExpenses = totalExpenses / monthsOfData;
    const avgMonthlyIncome = totalIncome / monthsOfData;
    const savingsRate = avgMonthlyIncome > 0 ? ((avgMonthlyIncome - avgMonthlyExpenses) / avgMonthlyIncome) * 100 : 0;

    // Category breakdown
    const categoryTotals = new Map<string, number>();
    for (const expense of expenses) {
      const catName = (expense as any).category?.name || 'Uncategorized';
      categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + Number(expense.amount));
    }
    const categories = Array.from(categoryTotals.entries())
      .map(([name, total]) => ({ name: sanitizeForPrompt(name, 50), monthlyAvg: Math.round((total / monthsOfData) * 100) / 100 }))
      .sort((a, b) => b.monthlyAvg - a.monthlyAvg)
      .slice(0, 10);

    // Calculate months remaining
    const deadlineDate = new Date(goal.deadline);
    const monthsRemaining = Math.max(1, Math.ceil((deadlineDate.getTime() - now.getTime()) / (30 * 24 * 60 * 60 * 1000)));
    const targetAmount = Number(goal.targetAmount);
    const currentAmount = Number(goal.currentAmount);
    const remaining = targetAmount - currentAmount;
    const monthlyRequired = remaining / monthsRemaining;

    const responseModeInstruction = getResponseModeInstruction(responseMode);

    // Language mapping for AI responses
    const languageMap: Record<string, string> = {
      en: 'English',
      ru: 'Russian',
      de: 'German',
      es: 'Spanish',
      fr: 'French',
      pl: 'Polish',
      ua: 'Ukrainian',
      be: 'Belarusian',
      nl: 'Dutch',
      pt: 'European Portuguese',
      br: 'Brazilian Portuguese',
    };
    const languageName = languageMap[userLanguage] || 'English';

    const computed = computeGoalPlan({
      targetAmount,
      currentAmount,
      monthsRemaining,
      avgMonthlyIncome,
      avgMonthlyExpenses,
      now,
      deadline: deadlineDate,
    });
    const checkpointCount = computed.checkpoints.length;

    const prompt = `You are a financial planner. The numeric plan has already been computed; you only add judgment.

IMPORTANT: Respond in ${languageName}. All text fields (summary, labels) must be in ${languageName}.

${responseModeInstruction}

Goal: Save ${targetAmount} ${goal.currencyCode} by ${deadlineDate.toISOString().split('T')[0]}
Already saved: ${currentAmount} ${goal.currencyCode}
Remaining: ${remaining} ${goal.currencyCode}
Months remaining: ${monthsRemaining}
Monthly required: ${monthlyRequired.toFixed(2)}
Feasibility (already assessed): ${computed.feasibility}

User's financial profile (3-month average):
- Average monthly income: ${avgMonthlyIncome.toFixed(2)}
- Average monthly expenses: ${avgMonthlyExpenses.toFixed(2)}
- Current savings rate: ${savingsRate.toFixed(1)}%
- Top spending categories (monthly avg): ${JSON.stringify(categories)}

Provide:
1. categoryLimits: for the categories above where trimming is realistic, a suggested monthly limit (never above the current monthly average). Use the exact category names given.
2. checkpointLabels: exactly ${checkpointCount} short motivating labels for the savings milestones, in order from first to last.
3. summary: a brief actionable summary (2-3 sentences) consistent with the feasibility above.`;

    // Resolve user's preferred AI model
    const aiModel = resolveAiModel(aiModelPref).model;

    try {
      const completion = await this.openai.chat.completions.create({
        model: aiModel,
        ...NO_REASONING,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_completion_tokens: 2000,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'goal_plan_narrative',
            strict: true,
            schema: {
              type: 'object',
              properties: {
                categoryLimits: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      categoryName: { type: 'string' },
                      suggestedMonthly: { type: 'number' },
                    },
                    required: ['categoryName', 'suggestedMonthly'],
                    additionalProperties: false,
                  },
                },
                checkpointLabels: { type: 'array', items: { type: 'string' } },
                summary: { type: 'string' },
              },
              required: ['categoryLimits', 'checkpointLabels', 'summary'],
              additionalProperties: false,
            },
          },
        },
      });
      logCacheUsage(this.logger, 'goal-plan', completion.usage);

      const responseText = completion.choices[0]?.message?.content || '{}';
      let narrative: GoalPlanNarrative | null = null;

      try {
        narrative = JSON.parse(responseText);
      } catch {
        this.logger.warn('Failed to parse goal plan response');
      }

      const plan = mergeGoalPlan(
        computed,
        categories.map((c) => ({ name: c.name, monthlyAvg: c.monthlyAvg })),
        narrative,
        'Could not generate detailed plan. Save approximately ' + monthlyRequired.toFixed(2) + ' per month.',
      );

      // Save plan to goal
      await this.prisma.savingsGoal.update({
        where: { id: goalId },
        data: { aiPlan: plan as unknown as Prisma.InputJsonValue },
      });

      const updatedGoal = await this.prisma.savingsGoal.findUnique({ where: { id: goalId } });

      return {
        goal: this.mapGoal(updatedGoal!),
        plan,
      };
    } catch (error) {
      this.logger.error(`Failed to generate goal plan: ${error}`);
      throw error;
    }
  }

  async listGoals(accountId: string) {
    const goals = await this.prisma.savingsGoal.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
    return goals.map(this.mapGoal);
  }

  async getGoal(accountId: string, goalId: string) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });
    if (!goal) throw new NotFoundException('Goal not found');
    return this.mapGoal(goal);
  }

  async getProgress(accountId: string, goalId: string) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });
    if (!goal) throw new NotFoundException('Goal not found');

    const targetAmount = Number(goal.targetAmount);
    const currentAmount = Number(goal.currentAmount);
    const percentComplete = targetAmount > 0 ? (currentAmount / targetAmount) * 100 : 0;

    const now = new Date();
    const deadlineDate = new Date(goal.deadline);
    const createdAt = new Date(goal.createdAt);

    // Calculate if on track
    const totalDuration = deadlineDate.getTime() - createdAt.getTime();
    const elapsed = now.getTime() - createdAt.getTime();
    const expectedProgress = totalDuration > 0 ? (elapsed / totalDuration) * targetAmount : 0;
    const onTrack = currentAmount >= expectedProgress;
    const behindByAmount = Math.max(0, expectedProgress - currentAmount);

    // Calculate monthly needed from now
    const monthsRemaining = Math.max(1, Math.ceil((deadlineDate.getTime() - now.getTime()) / (30 * 24 * 60 * 60 * 1000)));
    const remaining = targetAmount - currentAmount;
    const monthlyNeeded = remaining / monthsRemaining;

    // Project completion date based on current rate
    const monthsElapsed = Math.max(1, Math.ceil(elapsed / (30 * 24 * 60 * 60 * 1000)));
    const monthlyRate = currentAmount / monthsElapsed;
    const monthsToComplete = monthlyRate > 0 ? remaining / monthlyRate : Infinity;
    const projectedDate = new Date(now.getTime() + monthsToComplete * 30 * 24 * 60 * 60 * 1000);

    return {
      goal: this.mapGoal(goal),
      percentComplete: Math.round(percentComplete * 100) / 100,
      onTrack,
      projectedCompletionDate: isFinite(monthsToComplete) ? projectedDate.toISOString().split('T')[0] : 'N/A',
      monthlyNeeded: Math.round(monthlyNeeded * 100) / 100,
      behindByAmount: Math.round(behindByAmount * 100) / 100,
    };
  }

  async updateGoal(
    accountId: string,
    goalId: string,
    dto: { name?: string; targetAmount?: number; deadline?: string; currentAmount?: number; status?: string },
    contributionMeta?: { userId: string; note?: string },
  ) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });
    if (!goal) throw new NotFoundException('Goal not found');

    const data: Prisma.SavingsGoalUncheckedUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.targetAmount !== undefined) data.targetAmount = dto.targetAmount;
    if (dto.deadline !== undefined) data.deadline = new Date(dto.deadline);
    if (dto.currentAmount !== undefined) data.currentAmount = dto.currentAmount;
    if (dto.status !== undefined) data.status = dto.status;

    // Auto-complete: mark as completed when currentAmount reaches targetAmount
    if (dto.currentAmount !== undefined && goal.status === 'active') {
      const target = dto.targetAmount !== undefined ? dto.targetAmount : Number(goal.targetAmount);
      if (dto.currentAmount >= target) {
        data.status = 'completed';
      }
    }

    // Record contribution when funds are added (positive delta)
    const shouldRecordContribution =
      contributionMeta &&
      dto.currentAmount !== undefined &&
      Number(dto.currentAmount) > Number(goal.currentAmount);

    if (shouldRecordContribution) {
      const delta = Number(dto.currentAmount) - Number(goal.currentAmount);
      const [updated] = await this.prisma.$transaction([
        this.prisma.savingsGoal.update({ where: { id: goalId }, data }),
        this.prisma.goalContribution.create({
          data: {
            goalId,
            accountId,
            userId: contributionMeta!.userId,
            amount: delta,
            currencyCode: goal.currencyCode,
            note: contributionMeta!.note ?? null,
          },
        }),
      ]);
      return this.mapGoal(updated);
    }

    const updated = await this.prisma.savingsGoal.update({
      where: { id: goalId },
      data,
    });
    return this.mapGoal(updated);
  }

  /**
   * Reverts an `updateGoal` write for the chat "undo" tool: restores the pre-write
   * `currentAmount`/`status` and removes the `GoalContribution` row that write created (if any).
   * `contributionId` is a `deleteMany` (not `delete`) so a row already gone — e.g. a duplicate
   * undo attempt — is a no-op, not a thrown error. The caller (`AiUndoToolsService.revertGoalBalance`)
   * is responsible for verifying the goal hasn't moved again since the write being undone.
   */
  async revertGoalUpdate(
    accountId: string,
    goalId: string,
    previousAmount: number,
    previousStatus: string,
    contributionId?: string,
  ) {
    const goal = await this.prisma.savingsGoal.findFirst({ where: { id: goalId, accountId } });
    if (!goal) throw new NotFoundException('Goal not found');

    const [updated] = await this.prisma.$transaction([
      this.prisma.savingsGoal.update({
        where: { id: goalId },
        data: { currentAmount: previousAmount, status: previousStatus },
      }),
      ...(contributionId
        ? [this.prisma.goalContribution.deleteMany({ where: { id: contributionId, goalId } })]
        : []),
    ]);
    return this.mapGoal(updated);
  }

  async getContributions(accountId: string, goalId: string) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });
    if (!goal) return [];

    const rows = await this.prisma.goalContribution.findMany({
      where: { goalId, accountId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return rows.map((r) => ({
      id: r.id,
      goalId: r.goalId,
      accountId: r.accountId,
      userId: r.userId,
      amount: Number(r.amount),
      currencyCode: r.currencyCode,
      note: r.note ?? null,
      createdAt: r.createdAt,
    }));
  }

  async deleteGoal(accountId: string, goalId: string) {
    const goal = await this.prisma.savingsGoal.findFirst({
      where: { id: goalId, accountId },
    });
    if (!goal) throw new NotFoundException('Goal not found');

    await this.prisma.savingsGoal.delete({ where: { id: goalId } });
    return { success: true };
  }

  private mapGoal(goal: any) {
    return {
      id: goal.id,
      accountId: goal.accountId,
      userId: goal.userId,
      name: goal.name,
      targetAmount: Number(goal.targetAmount),
      currentAmount: Number(goal.currentAmount),
      currencyCode: goal.currencyCode,
      deadline: goal.deadline,
      status: goal.status,
      aiPlan: goal.aiPlan || undefined,
      createdAt: goal.createdAt,
      updatedAt: goal.updatedAt,
    };
  }
}
