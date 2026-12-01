import { TelegramLinkService } from '../telegram-link.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { VoiceDigestService } from '../../voice-digest/voice-digest.service';
import { CacheService } from '../../../common/cache/cache.service';
import { BotContext } from '../types';
export declare class CommandHandler {
    private readonly linkService;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly voiceDigestService;
    private readonly cache;
    private readonly logger;
    constructor(linkService: TelegramLinkService, prisma: PrismaService, subscriptionsService: UsageTrackingService, voiceDigestService: VoiceDigestService, cache: CacheService);
    handleStart(ctx: BotContext): Promise<void>;
    handleLink(ctx: BotContext): Promise<void>;
    handleUnlink(ctx: BotContext): Promise<void>;
    handleAccount(ctx: BotContext): Promise<void>;
    handleAccountCallback(ctx: BotContext, accountId: string): Promise<void>;
    handleNewChat(ctx: BotContext): Promise<void>;
    handleUsage(ctx: BotContext): Promise<void>;
    handleDigest(ctx: BotContext): Promise<void>;
    handleHelp(ctx: BotContext): Promise<void>;
    private getAccountName;
}
