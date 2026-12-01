import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
export declare class GoalPlannerService {
    private readonly configService;
    private readonly prisma;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService);
    createGoal(accountId: string, userId: string, dto: {
        name: string;
        targetAmount: number;
        currencyCode: string;
        deadline: string;
    }): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        plan: {
            checkpoints: import("./goal-plan.util").GoalCheckpoint[];
            categoryLimits: import("./goal-plan.util").GoalCategoryLimit[];
            summary: string;
            monthlyContribution: number;
            weeklyContribution: number;
            estimatedCompletionDate: string;
            feasibility: import("./goal-plan.util").GoalFeasibility;
        };
    }>;
    generatePlan(accountId: string, goalId: string, userId?: string): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        plan: {
            checkpoints: import("./goal-plan.util").GoalCheckpoint[];
            categoryLimits: import("./goal-plan.util").GoalCategoryLimit[];
            summary: string;
            monthlyContribution: number;
            weeklyContribution: number;
            estimatedCompletionDate: string;
            feasibility: import("./goal-plan.util").GoalFeasibility;
        };
    }>;
    listGoals(accountId: string): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }[]>;
    getGoal(accountId: string, goalId: string): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }>;
    getProgress(accountId: string, goalId: string): Promise<{
        goal: {
            id: any;
            accountId: any;
            userId: any;
            name: any;
            targetAmount: number;
            currentAmount: number;
            currencyCode: any;
            deadline: any;
            status: any;
            aiPlan: any;
            createdAt: any;
            updatedAt: any;
        };
        percentComplete: number;
        onTrack: boolean;
        projectedCompletionDate: string;
        monthlyNeeded: number;
        behindByAmount: number;
    }>;
    updateGoal(accountId: string, goalId: string, dto: {
        name?: string;
        targetAmount?: number;
        deadline?: string;
        currentAmount?: number;
        status?: string;
    }, contributionMeta?: {
        userId: string;
        note?: string;
    }): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }>;
    revertGoalUpdate(accountId: string, goalId: string, previousAmount: number, previousStatus: string, contributionId?: string): Promise<{
        id: any;
        accountId: any;
        userId: any;
        name: any;
        targetAmount: number;
        currentAmount: number;
        currencyCode: any;
        deadline: any;
        status: any;
        aiPlan: any;
        createdAt: any;
        updatedAt: any;
    }>;
    getContributions(accountId: string, goalId: string): Promise<{
        id: string;
        goalId: string;
        accountId: string;
        userId: string;
        amount: number;
        currencyCode: string;
        note: string | null;
        createdAt: Date;
    }[]>;
    deleteGoal(accountId: string, goalId: string): Promise<{
        success: boolean;
    }>;
    private mapGoal;
}
