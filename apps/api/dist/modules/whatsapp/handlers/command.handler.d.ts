import { WhatsAppLinkService } from '../whatsapp-link.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { PrismaService } from '../../../database/prisma.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { VoiceDigestService } from '../../voice-digest/voice-digest.service';
import { CacheService } from '../../../common/cache/cache.service';
import { WhatsAppUserState } from '../types';
export declare class CommandHandler {
    private readonly linkService;
    private readonly client;
    private readonly prisma;
    private readonly subscriptionsService;
    private readonly voiceDigestService;
    private readonly cache;
    private readonly logger;
    constructor(linkService: WhatsAppLinkService, client: WhatsAppClientService, prisma: PrismaService, subscriptionsService: UsageTrackingService, voiceDigestService: VoiceDigestService, cache: CacheService);
    handleLink(waPhoneNumber: string, code: string, profileName?: string): Promise<void>;
    handleHelp(userState: WhatsAppUserState): Promise<void>;
    handleDigest(args: string, userState: WhatsAppUserState): Promise<void>;
    handleUnlink(userState: WhatsAppUserState): Promise<void>;
    handleAccount(userState: WhatsAppUserState): Promise<void>;
    handleNewChat(userState: WhatsAppUserState): Promise<void>;
    handleUsage(userState: WhatsAppUserState): Promise<void>;
    handleAccountCallback(accountId: string, userState: WhatsAppUserState): Promise<void>;
}
