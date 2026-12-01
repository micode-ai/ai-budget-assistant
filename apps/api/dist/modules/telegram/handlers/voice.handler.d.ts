import { WhisperService } from '../../ai/services/whisper.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { ChatHandler } from './chat.handler';
import { BotContext } from '../types';
export declare class VoiceHandler {
    private readonly whisperService;
    private readonly chatHandler;
    private readonly subscriptionsService;
    private readonly logger;
    constructor(whisperService: WhisperService, chatHandler: ChatHandler, subscriptionsService: UsageTrackingService);
    handle(ctx: BotContext): Promise<void>;
}
