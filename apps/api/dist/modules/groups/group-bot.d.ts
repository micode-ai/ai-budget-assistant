export declare const BOT_GROUP_PICKER_MAX = 10;
export declare const BOT_GROUP_DRAFT_TTL_SEC = 1800;
export declare const BOT_GROUP_DESCRIPTION_MAX = 120;
export interface ParsedGroupCommand {
    amount: number;
    currencyCode: string | null;
    description: string;
}
export declare function parseGroupCommand(args: string): ParsedGroupCommand | null;
export declare function truncateCodePoints(s: string, max: number): string;
export declare const BOT_REQUEST_ID_PREFIX = "bot:";
export declare function botClientRequestId(namespace: string, messageKey: string, userId: string, groupId: string): string;
export declare function formatBotMoney(amount: number, currency: string): string;
