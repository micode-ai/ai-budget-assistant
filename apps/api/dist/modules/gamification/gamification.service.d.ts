import { PrismaService } from '../../database/prisma.service';
import { StreakService } from './streak.service';
export declare class GamificationService {
    private readonly prisma;
    private readonly streakService;
    constructor(prisma: PrismaService, streakService: StreakService);
    getDefinitions(): Promise<import("./achievement-definitions").AchievementDef[]>;
    getProfile(accountId: string, userId: string): Promise<{
        totalXp: number;
        level: number;
        levelProgress: number;
        currentStreak: number;
        longestStreak: number;
        lastActivityDate: string | undefined;
        achievements: {
            achievementId: string;
            isCompleted: boolean;
            progress: number;
            unlockedAt: string | undefined;
        }[];
        recentBadges: {
            achievementId: string;
            unlockedAt: string;
        }[];
    }>;
    checkAchievements(accountId: string, userId: string): Promise<{
        newlyUnlocked: {
            achievementId: string;
            unlockedAt: string;
        }[];
        updatedProgress: {
            achievementId: string;
            progress: number;
        }[];
        streakUpdated: boolean;
        currentStreak: number;
    }>;
}
