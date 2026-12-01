import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import type { VoiceDigestChannel } from '@budget/shared-types';
import { DigestChannelRegistry, DigestPayload, DigestSender } from '../../voice-digest/digest-channel.registry';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppLinkService } from '../whatsapp-link.service';
export declare class WhatsAppDigestSender implements DigestSender, OnModuleInit {
    private readonly registry;
    private readonly client;
    private readonly linkService;
    private readonly config;
    private readonly redis;
    readonly channel: VoiceDigestChannel;
    constructor(registry: DigestChannelRegistry, client: WhatsAppClientService, linkService: WhatsAppLinkService, config: ConfigService, redis: Redis);
    onModuleInit(): void;
    isLinked(userId: string): Promise<boolean>;
    accountIdFor(userId: string): Promise<string | null>;
    send(payload: DigestPayload): Promise<'sent' | 'template'>;
    takeDigestRecipient(wamid: string): Promise<string | null>;
    deliverPending(userId: string): Promise<boolean>;
    private deliverDirect;
    private rememberMessage;
    private sendViaTemplate;
}
