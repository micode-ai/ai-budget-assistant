export interface AchievementDef {
    id: string;
    category: 'budget' | 'tracking' | 'streak' | 'milestone' | 'savings' | 'social';
    icon: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    threshold?: number;
    xpReward: number;
    titleKey: string;
    descriptionKey: string;
}
export declare const ACHIEVEMENT_DEFINITIONS: AchievementDef[];
export declare const XP_PER_LEVEL = 100;
export declare function getLevel(totalXp: number): {
    level: number;
    progress: number;
};
