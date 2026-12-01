import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { GroupsService } from './groups.service';
export declare const BOT_GROUP_RATE_LIMIT = 20;
export declare const BOT_GROUP_RATE_WINDOW_MS = 60000;
export type BotT = (key: string, lang?: string, params?: Record<string, string>) => string;
export interface GroupBotPlatform {
    keyPrefix: string;
    t: BotT;
    escape: (s: string) => string;
    command: string;
}
export interface GroupBotCaller {
    userId: string;
    language: string;
}
export interface GroupBotOption {
    index: number;
    label: string;
}
export type GroupBotReply = {
    kind: 'text';
    text: string;
} | {
    kind: 'picker';
    text: string;
    buttonLabel: string;
    draftId: string;
    options: GroupBotOption[];
} | {
    kind: 'confirm';
    text: string;
    draftId: string;
    confirmLabel: string;
    cancelLabel: string;
};
export interface GroupBotDraft {
    userId: string;
    amount: number;
    currencyCode: string | null;
    description: string;
    messageKey: string;
    candidates: string[];
    groupId: string | null;
}
interface BotGroupRow {
    id: string;
    name: string;
    emoji: string | null;
    currencyCode: string;
}
export declare class GroupBotService {
    private readonly prisma;
    private readonly cache;
    private readonly groups;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService, groups: GroupsService);
    private key;
    listActiveGroups(userId: string): Promise<BotGroupRow[]>;
    private resolveMembership;
    private groupLabel;
    private loadDraft;
    private withinRateLimit;
    private replaceActiveDraft;
    start(p: GroupBotPlatform, caller: GroupBotCaller, args: string, messageKey: string): Promise<GroupBotReply>;
    pick(p: GroupBotPlatform, caller: GroupBotCaller, draftId: string, rawIndex: string): Promise<GroupBotReply>;
    private card;
    confirm(p: GroupBotPlatform, caller: GroupBotCaller, draftId: string): Promise<GroupBotReply>;
    cancel(p: GroupBotPlatform, caller: GroupBotCaller, draftId: string): Promise<GroupBotReply>;
}
export {};
