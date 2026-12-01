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
Object.defineProperty(exports, "__esModule", { value: true });
exports.GamificationService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const streak_service_1 = require("./streak.service");
const achievement_definitions_1 = require("./achievement-definitions");
const expense_filters_1 = require("../../common/utils/expense-filters");
let GamificationService = class GamificationService {
    constructor(prisma, streakService) {
        this.prisma = prisma;
        this.streakService = streakService;
    }
    async getDefinitions() {
        return achievement_definitions_1.ACHIEVEMENT_DEFINITIONS;
    }
    async getProfile(accountId, userId) {
        const [achievements, streak] = await Promise.all([
            this.prisma.userAchievement.findMany({
                where: { accountId, userId },
            }),
            this.streakService.getStreak(accountId, userId),
        ]);
        const totalXp = achievements
            .filter((a) => a.isCompleted)
            .reduce((sum, a) => {
            const def = achievement_definitions_1.ACHIEVEMENT_DEFINITIONS.find((d) => d.id === a.achievementId);
            return sum + (def?.xpReward || 0);
        }, 0);
        const { level, progress } = (0, achievement_definitions_1.getLevel)(totalXp);
        const recentBadges = achievements
            .filter((a) => a.isCompleted && a.unlockedAt)
            .sort((a, b) => (b.unlockedAt.getTime() - a.unlockedAt.getTime()))
            .slice(0, 5);
        return {
            totalXp,
            level,
            levelProgress: progress,
            currentStreak: streak?.currentStreak || 0,
            longestStreak: streak?.longestStreak || 0,
            lastActivityDate: streak?.lastActivityDate?.toISOString(),
            achievements: achievements.map((a) => ({
                achievementId: a.achievementId,
                isCompleted: a.isCompleted,
                progress: a.progress,
                unlockedAt: a.unlockedAt?.toISOString(),
            })),
            recentBadges: recentBadges.map((a) => ({
                achievementId: a.achievementId,
                unlockedAt: a.unlockedAt.toISOString(),
            })),
        };
    }
    async checkAchievements(accountId, userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { timezone: true },
        });
        const streakResult = await this.streakService.updateStreak(accountId, userId, user?.timezone || 'UTC');
        const [expenseCount, incomeCount, budgetCount, streak] = await Promise.all([
            this.prisma.expense.count({ where: { accountId, userId, isDeleted: false } }),
            this.prisma.income.count({ where: { accountId, userId, isDeleted: false } }),
            this.prisma.budget.count({ where: { accountId, userId, isDeleted: false } }),
            this.streakService.getStreak(accountId, userId),
        ]);
        const referralCount = await this.prisma.referral.count({
            where: { referrerUserId: userId, status: 'qualified' },
        });
        const referralUser = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { defaultAccountId: true },
        });
        const referralAccountId = referralUser?.defaultAccountId || accountId;
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        const [expenseSum, incomeSum] = await Promise.all([
            this.prisma.expense.aggregate({
                where: { accountId, userId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: startOfMonth, lte: endOfMonth } },
                _sum: { amount: true },
            }),
            this.prisma.income.aggregate({
                where: { accountId, userId, isDeleted: false, ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE, date: { gte: startOfMonth, lte: endOfMonth } },
                _sum: { amount: true },
            }),
        ]);
        const monthlyExpenses = Number(expenseSum._sum.amount || 0);
        const monthlyIncome = Number(incomeSum._sum.amount || 0);
        let budgetCompliant = false;
        const activeBudgets = await this.prisma.budget.findMany({
            where: { accountId, userId, isDeleted: false, isActive: true },
            include: { categoryAllocations: { where: { isDeleted: false }, select: { categoryId: true } } },
        });
        if (activeBudgets.length > 0) {
            const budgetChecks = await Promise.all(activeBudgets.map(async (budget) => {
                const categoryIds = budget.categoryAllocations.map((a) => a.categoryId);
                const spent = await this.prisma.expense.aggregate({
                    where: {
                        accountId,
                        isDeleted: false,
                        ...expense_filters_1.EXCLUDE_SPLIT_RECEIVABLE,
                        currencyCode: budget.currencyCode,
                        date: { gte: budget.startDate, lte: budget.endDate || now },
                        ...(categoryIds.length > 0 ? { categoryId: { in: categoryIds } } : {}),
                    },
                    _sum: { amount: true },
                });
                return Number(spent._sum.amount || 0) <= Number(budget.amount);
            }));
            budgetCompliant = budgetChecks.every((ok) => ok);
        }
        const newlyUnlocked = [];
        const updatedProgress = [];
        for (const def of achievement_definitions_1.ACHIEVEMENT_DEFINITIONS) {
            let progress = 0;
            let completed = false;
            switch (def.id) {
                case 'first_expense':
                case 'expenses_10':
                case 'expenses_50':
                case 'expenses_100':
                case 'expenses_500':
                    progress = Math.min(100, Math.round((expenseCount / (def.threshold || 1)) * 100));
                    completed = expenseCount >= (def.threshold || 1);
                    break;
                case 'first_budget':
                    progress = budgetCount >= 1 ? 100 : 0;
                    completed = budgetCount >= 1;
                    break;
                case 'budget_month_no_exceed':
                    if (budgetCompliant && activeBudgets.length > 0) {
                        const dayOfMonth = now.getDate();
                        progress = Math.min(100, Math.round((dayOfMonth / 30) * 100));
                        completed = dayOfMonth >= 28 && budgetCompliant;
                    }
                    break;
                case 'budget_3months_no_exceed': {
                    const monthAchievement = await this.prisma.userAchievement.findUnique({
                        where: {
                            userId_accountId_achievementId: {
                                userId, accountId, achievementId: 'budget_month_no_exceed',
                            },
                        },
                    });
                    if (monthAchievement?.isCompleted) {
                        progress = 33;
                    }
                    break;
                }
                case 'streak_3':
                case 'streak_7':
                case 'streak_30':
                case 'streak_100': {
                    const currentStreak = streak?.currentStreak || 0;
                    progress = Math.min(100, Math.round((currentStreak / (def.threshold || 1)) * 100));
                    completed = currentStreak >= (def.threshold || 1);
                    break;
                }
                case 'first_income':
                    progress = incomeCount >= 1 ? 100 : 0;
                    completed = incomeCount >= 1;
                    break;
                case 'net_positive_month':
                    if (monthlyIncome > 0 || monthlyExpenses > 0) {
                        const ratio = monthlyIncome > 0 ? (monthlyIncome / Math.max(monthlyExpenses, 1)) * 100 : 0;
                        progress = Math.min(100, Math.round(ratio));
                        completed = monthlyIncome > monthlyExpenses && monthlyIncome > 0;
                    }
                    break;
                case 'referrals_5':
                case 'referrals_10_ambassador': {
                    progress = Math.min(100, Math.round((referralCount / (def.threshold || 1)) * 100));
                    completed = referralCount >= (def.threshold || 1);
                    break;
                }
            }
            const achievementAccountId = def.category === 'social' ? referralAccountId : accountId;
            const existing = await this.prisma.userAchievement.findUnique({
                where: {
                    userId_accountId_achievementId: { userId, accountId: achievementAccountId, achievementId: def.id },
                },
            });
            if (existing) {
                if (!existing.isCompleted && completed) {
                    await this.prisma.userAchievement.update({
                        where: { id: existing.id },
                        data: { progress: 100, isCompleted: true, unlockedAt: now },
                    });
                    newlyUnlocked.push({ achievementId: def.id, unlockedAt: now.toISOString() });
                }
                else if (progress > existing.progress) {
                    await this.prisma.userAchievement.update({
                        where: { id: existing.id },
                        data: { progress },
                    });
                    updatedProgress.push({ achievementId: def.id, progress });
                }
            }
            else {
                await this.prisma.userAchievement.upsert({
                    where: {
                        userId_accountId_achievementId: { userId, accountId: achievementAccountId, achievementId: def.id },
                    },
                    update: {
                        progress: completed ? 100 : progress,
                        isCompleted: completed,
                        unlockedAt: completed ? now : null,
                    },
                    create: {
                        userId,
                        accountId: achievementAccountId,
                        achievementId: def.id,
                        progress: completed ? 100 : progress,
                        isCompleted: completed,
                        unlockedAt: completed ? now : null,
                    },
                });
                if (completed) {
                    newlyUnlocked.push({ achievementId: def.id, unlockedAt: now.toISOString() });
                }
                else {
                    updatedProgress.push({ achievementId: def.id, progress });
                }
            }
        }
        return {
            newlyUnlocked,
            updatedProgress,
            streakUpdated: streakResult.updated,
            currentStreak: streakResult.currentStreak,
        };
    }
};
exports.GamificationService = GamificationService;
exports.GamificationService = GamificationService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        streak_service_1.StreakService])
], GamificationService);
//# sourceMappingURL=gamification.service.js.map