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
var GoalPlannerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GoalPlannerService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const response_mode_helper_1 = require("./response-mode.helper");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const goal_plan_util_1 = require("./goal-plan.util");
const expense_filters_1 = require("../../../common/utils/expense-filters");
let GoalPlannerService = GoalPlannerService_1 = class GoalPlannerService {
    constructor(configService, prisma) {
        this.configService = configService;
        this.prisma = prisma;
        this.logger = new common_1.Logger(GoalPlannerService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async createGoal(accountId, userId, dto) {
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
        const plan = await this.generatePlan(accountId, goal.id, userId);
        return plan;
    }
    async generatePlan(accountId, goalId, userId) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal) {
            throw new common_1.NotFoundException('Goal not found');
        }
        let responseMode = 'balanced';
        let userLanguage = 'en';
        let aiModelPref;
        const resolvedUserId = userId || goal.userId;
        if (resolvedUserId) {
            const user = await this.prisma.user.findUnique({
                where: { id: resolvedUserId },
                select: { aiResponseMode: true, language: true, aiModel: true }
            });
            responseMode = user?.aiResponseMode || 'balanced';
            userLanguage = user?.language || 'en';
            aiModelPref = user?.aiModel ?? undefined;
        }
        const now = new Date();
        const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
        const [expenses, incomes] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: threeMonthsAgo } },
                include: { category: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: threeMonthsAgo } },
            }),
        ]);
        const monthsOfData = Math.max(1, Math.ceil((now.getTime() - threeMonthsAgo.getTime()) / (30 * 24 * 60 * 60 * 1000)));
        const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const totalIncome = incomes.reduce((sum, i) => sum + Number(i.amount), 0);
        const avgMonthlyExpenses = totalExpenses / monthsOfData;
        const avgMonthlyIncome = totalIncome / monthsOfData;
        const savingsRate = avgMonthlyIncome > 0 ? ((avgMonthlyIncome - avgMonthlyExpenses) / avgMonthlyIncome) * 100 : 0;
        const categoryTotals = new Map();
        for (const expense of expenses) {
            const catName = expense.category?.name || 'Uncategorized';
            categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + Number(expense.amount));
        }
        const categories = Array.from(categoryTotals.entries())
            .map(([name, total]) => ({ name: (0, sanitize_1.sanitizeForPrompt)(name, 50), monthlyAvg: Math.round((total / monthsOfData) * 100) / 100 }))
            .sort((a, b) => b.monthlyAvg - a.monthlyAvg)
            .slice(0, 10);
        const deadlineDate = new Date(goal.deadline);
        const monthsRemaining = Math.max(1, Math.ceil((deadlineDate.getTime() - now.getTime()) / (30 * 24 * 60 * 60 * 1000)));
        const targetAmount = Number(goal.targetAmount);
        const currentAmount = Number(goal.currentAmount);
        const remaining = targetAmount - currentAmount;
        const monthlyRequired = remaining / monthsRemaining;
        const responseModeInstruction = (0, response_mode_helper_1.getResponseModeInstruction)(responseMode);
        const languageMap = {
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
        const computed = (0, goal_plan_util_1.computeGoalPlan)({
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
        const aiModel = (0, model_resolver_1.resolveAiModel)(aiModelPref).model;
        try {
            const completion = await this.openai.chat.completions.create({
                model: aiModel,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3,
                max_tokens: 2000,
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
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'goal-plan', completion.usage);
            const responseText = completion.choices[0]?.message?.content || '{}';
            let narrative = null;
            try {
                narrative = JSON.parse(responseText);
            }
            catch {
                this.logger.warn('Failed to parse goal plan response');
            }
            const plan = (0, goal_plan_util_1.mergeGoalPlan)(computed, categories.map((c) => ({ name: c.name, monthlyAvg: c.monthlyAvg })), narrative, 'Could not generate detailed plan. Save approximately ' + monthlyRequired.toFixed(2) + ' per month.');
            await this.prisma.savingsGoal.update({
                where: { id: goalId },
                data: { aiPlan: plan },
            });
            const updatedGoal = await this.prisma.savingsGoal.findUnique({ where: { id: goalId } });
            return {
                goal: this.mapGoal(updatedGoal),
                plan,
            };
        }
        catch (error) {
            this.logger.error(`Failed to generate goal plan: ${error}`);
            throw error;
        }
    }
    async listGoals(accountId) {
        const goals = await this.prisma.savingsGoal.findMany({
            where: { accountId },
            orderBy: { createdAt: 'desc' },
        });
        return goals.map(this.mapGoal);
    }
    async getGoal(accountId, goalId) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal)
            throw new common_1.NotFoundException('Goal not found');
        return this.mapGoal(goal);
    }
    async getProgress(accountId, goalId) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal)
            throw new common_1.NotFoundException('Goal not found');
        const targetAmount = Number(goal.targetAmount);
        const currentAmount = Number(goal.currentAmount);
        const percentComplete = targetAmount > 0 ? (currentAmount / targetAmount) * 100 : 0;
        const now = new Date();
        const deadlineDate = new Date(goal.deadline);
        const createdAt = new Date(goal.createdAt);
        const totalDuration = deadlineDate.getTime() - createdAt.getTime();
        const elapsed = now.getTime() - createdAt.getTime();
        const expectedProgress = totalDuration > 0 ? (elapsed / totalDuration) * targetAmount : 0;
        const onTrack = currentAmount >= expectedProgress;
        const behindByAmount = Math.max(0, expectedProgress - currentAmount);
        const monthsRemaining = Math.max(1, Math.ceil((deadlineDate.getTime() - now.getTime()) / (30 * 24 * 60 * 60 * 1000)));
        const remaining = targetAmount - currentAmount;
        const monthlyNeeded = remaining / monthsRemaining;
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
    async updateGoal(accountId, goalId, dto, contributionMeta) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal)
            throw new common_1.NotFoundException('Goal not found');
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.targetAmount !== undefined)
            data.targetAmount = dto.targetAmount;
        if (dto.deadline !== undefined)
            data.deadline = new Date(dto.deadline);
        if (dto.currentAmount !== undefined)
            data.currentAmount = dto.currentAmount;
        if (dto.status !== undefined)
            data.status = dto.status;
        if (dto.currentAmount !== undefined && goal.status === 'active') {
            const target = dto.targetAmount !== undefined ? dto.targetAmount : Number(goal.targetAmount);
            if (dto.currentAmount >= target) {
                data.status = 'completed';
            }
        }
        const shouldRecordContribution = contributionMeta &&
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
                        userId: contributionMeta.userId,
                        amount: delta,
                        currencyCode: goal.currencyCode,
                        note: contributionMeta.note ?? null,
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
    async revertGoalUpdate(accountId, goalId, previousAmount, previousStatus, contributionId) {
        const goal = await this.prisma.savingsGoal.findFirst({ where: { id: goalId, accountId } });
        if (!goal)
            throw new common_1.NotFoundException('Goal not found');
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
    async getContributions(accountId, goalId) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal)
            return [];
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
    async deleteGoal(accountId, goalId) {
        const goal = await this.prisma.savingsGoal.findFirst({
            where: { id: goalId, accountId },
        });
        if (!goal)
            throw new common_1.NotFoundException('Goal not found');
        await this.prisma.savingsGoal.delete({ where: { id: goalId } });
        return { success: true };
    }
    mapGoal(goal) {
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
};
exports.GoalPlannerService = GoalPlannerService;
exports.GoalPlannerService = GoalPlannerService = GoalPlannerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService])
], GoalPlannerService);
//# sourceMappingURL=goal-planner.service.js.map