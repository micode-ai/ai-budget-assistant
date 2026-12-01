import type { CategorizeSuggestionGroup } from '@budget/shared-types';
export declare const LANGUAGE_NAMES: Record<string, string>;
export declare function resolveDailyLimit(raw: string | undefined): number;
export declare function categorizeQuotaKey(accountId: string): string;
export declare function categorizeResultKey(prefix: string, accountId: string, candidateIds: string[], categories: Array<{
    id: string;
    name: string;
}>): string;
export interface CategorizeModelOutcome {
    assignments: Array<[id: string, categoryId: string]>;
    proposals: Array<{
        name: string;
        ids: string[];
    }>;
}
export declare function toModelOutcome(validated: ValidatedCategorization, rows: Array<{
    id: string;
}>): CategorizeModelOutcome;
export declare function mergeOutcomeIntoGroups(groups: Map<string, CategorizeSuggestionGroup>, claimed: Set<string>, outcome: CategorizeModelOutcome | null, validIds: Set<string>): void;
export declare function sortedGroups(groups: Map<string, CategorizeSuggestionGroup>): CategorizeSuggestionGroup[];
export declare const MAX_NEW_CATEGORIES = 5;
export declare const MIN_EXPENSES_PER_NEW_CATEGORY = 2;
export interface ValidatedCategorization {
    assignments: Map<number, string>;
    proposals: Array<{
        name: string;
        indexes: number[];
    }>;
    unassigned: number[];
}
export declare function normalizeProposalName(name: unknown): string | null;
export declare function validateCategorization(raw: unknown, candidateCount: number, categories: Array<{
    id: string;
    name: string;
}>): ValidatedCategorization;
export declare function merchantWords(merchant: string | null | undefined): string[];
export declare function matchByMerchant(unassigned: Array<{
    id: string;
    merchant: string | null;
}>, groups: Array<{
    key: string;
    merchants: Array<string | null>;
}>): Map<string, string>;
