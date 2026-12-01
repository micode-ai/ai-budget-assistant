import { GamificationService } from './gamification.service';
import type { AuthenticatedRequest } from '../../common/types';
export declare class GamificationController {
    private readonly gamificationService;
    constructor(gamificationService: GamificationService);
    getProfile(req: AuthenticatedRequest): Promise<{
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
    checkAchievements(req: AuthenticatedRequest): Promise<{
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
    getDefinitions(): Promise<import("./achievement-definitions").AchievementDef[]>;
}
