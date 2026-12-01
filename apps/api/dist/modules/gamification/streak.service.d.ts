import { PrismaService } from '../../database/prisma.service';
export declare class StreakService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getStreak(accountId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        streakType: string;
        currentStreak: number;
        longestStreak: number;
        lastActivityDate: Date;
        streakStartDate: Date;
    } | null>;
    updateStreak(accountId: string, userId: string, userTimezone: string): Promise<{
        currentStreak: number;
        longestStreak: number;
        updated: boolean;
    }>;
}
