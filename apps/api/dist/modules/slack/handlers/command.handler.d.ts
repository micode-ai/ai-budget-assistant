import { SlackLinkService } from '../slack-link.service';
import { SlackClientService } from '../slack-client.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { VoiceDigestService } from '../../voice-digest/voice-digest.service';
import { CacheService } from '../../../common/cache/cache.service';
import { SlackUserState } from '../types';
export declare class CommandHandler {
    private readonly linkService;
    private readonly slackClient;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly voiceDigestService;
    private readonly cache;
    private readonly logger;
    constructor(linkService: SlackLinkService, slackClient: SlackClientService, prisma: PrismaService, subscriptionsService: UsageTrackingService, voiceDigestService: VoiceDigestService, cache: CacheService);
    handleLink(slackUserId: string, slackTeamId: string, code: string, channel: string, profileName?: string): Promise<void>;
    handleHelp(userState: SlackUserState): Promise<void>;
    handleDigest(args: string, userState: SlackUserState): Promise<void>;
    handleUnlink(userState: SlackUserState): Promise<void>;
    handleAccount(userState: SlackUserState): Promise<void>;
    handleNewChat(userState: SlackUserState): Promise<void>;
    handleUsage(userState: SlackUserState): Promise<void>;
    handleAccountCallback(accountId: string, userState: SlackUserState): Promise<void>;
}
