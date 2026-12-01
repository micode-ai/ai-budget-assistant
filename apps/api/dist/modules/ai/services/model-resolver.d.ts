export declare const AI_MODEL_MAP: Record<string, string>;
export declare const AI_MAX_TOKENS_MAP: Record<string, number>;
export declare const AI_COST_MULTIPLIER: Record<string, number>;
export declare function resolveAiModel(pref?: string): {
    model: string;
    maxTokens: number;
};
export declare function getAiCostMultiplier(pref?: string): number;
export declare const CHEAP_MODEL = "gpt-4o-mini";
export declare function resolveCheapModel(): string;
