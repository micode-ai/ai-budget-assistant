import { AiResponseMode } from './response-mode.helper';
import type { UserContext } from './user-context-builder.service';
import type { ChatActionType } from '@budget/shared-types';
export declare class PromptBuilder {
    detectLanguage(text: string): string;
    localeToLanguageName(locale?: string | null): string | null;
    detectUserLanguage(userMessage: string, history: Array<{
        role: string;
        content: string;
    }>, uiLanguage?: string | null): string;
    private resolveVariant;
    buildSystemPrompt(context: UserContext, encryptionTier?: number, responseMode?: AiResponseMode, userMessage?: string, history?: Array<{
        role: string;
        content: string;
    }>, accountName?: string | null, baseCurrency?: string | null, uiLanguage?: string | null): string;
    private buildStaticSystemPrefix;
    private buildDynamicSystemSuffix;
    private buildNewUserInstruction;
    private buildContextData;
    buildActionSummary(actionType: ChatActionType, args: Record<string, unknown>, lang?: string): string;
    getConfirmPromptText(lang: string, summary: string): string;
    getConfirmText(lang: string, summary: string): string;
    getFailText(lang: string, errorMessage?: string): string;
    getShoppingListAddText(lang: string, listName: string, labels: string[]): string;
    getShoppingListRemoveText(lang: string, removedLabels: string[], notFoundLabels: string[]): string;
    getRejectText(lang: string): string;
    getUndoConfirmText(lang: string, data: Record<string, unknown>): string;
    getUndoUnavailableText(lang: string, kind: 'nothing' | 'stale'): string;
}
