import { ConfigService } from '@nestjs/config';
import type { UpdateVoiceDigestDto, VoiceDigestChannel, VoiceDigestSettings } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DigestChannelRegistry } from './digest-channel.registry';
import { VoiceDigestFactsService } from './voice-digest-facts.service';
import { VoiceDigestNarratorService } from './voice-digest-narrator.service';
import { TtsService } from './tts.service';
export type DigestOutcome = 'sent' | 'template' | 'empty' | 'encrypted' | 'no_channel' | 'unavailable' | 'blocked' | 'failed';
export declare class VoiceDigestService {
    private readonly prisma;
    private readonly registry;
    private readonly factsService;
    private readonly narrator;
    private readonly tts;
    private readonly subscriptions;
    private readonly notifications;
    private readonly config;
    private readonly logger;
    constructor(prisma: PrismaService, registry: DigestChannelRegistry, factsService: VoiceDigestFactsService, narrator: VoiceDigestNarratorService, tts: TtsService, subscriptions: UsageTrackingService, notifications: NotificationsService, config: ConfigService);
    runForUser(userId: string, opts?: {
        force?: boolean;
        now?: Date;
        channel?: VoiceDigestChannel;
        preview?: boolean;
    }): Promise<DigestOutcome>;
    handleBlocked(userId: string, channel: VoiceDigestChannel): Promise<boolean>;
    private disableAndNotify;
    private resolveAccountId;
    getSettings(userId: string): Promise<VoiceDigestSettings>;
    updateSettings(userId: string, dto: UpdateVoiceDigestDto): Promise<VoiceDigestSettings>;
    enableFrom(userId: string, channel: VoiceDigestChannel): Promise<boolean>;
    private isWhatsAppTemplateConfigured;
    private isDeliverable;
    disable(userId: string): Promise<void>;
}
