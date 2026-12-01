import { OnModuleInit } from '@nestjs/common';
import type { VoiceDigestChannel } from '@budget/shared-types';
import { DigestChannelRegistry, DigestPayload, DigestSender } from '../../voice-digest/digest-channel.registry';
import { TelegramBotService } from '../telegram-bot.service';
import { TelegramLinkService } from '../telegram-link.service';
export declare class TelegramDigestSender implements DigestSender, OnModuleInit {
    private readonly registry;
    private readonly botService;
    private readonly linkService;
    readonly channel: VoiceDigestChannel;
    constructor(registry: DigestChannelRegistry, botService: TelegramBotService, linkService: TelegramLinkService);
    onModuleInit(): void;
    isLinked(userId: string): Promise<boolean>;
    accountIdFor(userId: string): Promise<string | null>;
    send(payload: DigestPayload): Promise<'sent' | 'template'>;
    private isBlocked;
}
