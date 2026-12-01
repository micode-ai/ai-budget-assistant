import type { ChatActionResult } from '@budget/shared-types';
export declare class AiHelpToolsService {
    private readonly index;
    executeSearchHelp(data: Record<string, unknown>): Promise<ChatActionResult>;
}
