import { OnModuleInit } from '@nestjs/common';
import type { VoiceDigestChannel } from '@budget/shared-types';
import { DigestChannelRegistry, DigestPayload, DigestSender } from '../../voice-digest/digest-channel.registry';
import { SlackClientService } from '../slack-client.service';
import { SlackLinkService } from '../slack-link.service';
export declare class SlackDigestSender implements DigestSender, OnModuleInit {
    private readonly registry;
    private readonly client;
    private readonly linkService;
    readonly channel: VoiceDigestChannel;
    private readonly logger;
    constructor(registry: DigestChannelRegistry, client: SlackClientService, linkService: SlackLinkService);
    onModuleInit(): void;
    isLinked(userId: string): Promise<boolean>;
    accountIdFor(userId: string): Promise<string | null>;
    send(payload: DigestPayload): Promise<'sent' | 'template'>;
    private isBlocked;
    private errorCode;
}
