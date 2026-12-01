import { WhisperService } from '../../ai/services/whisper.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { ChatHandler } from './chat.handler';
import { WaMediaMessage, WhatsAppUserState } from '../types';
export declare class VoiceHandler {
    private readonly whisperService;
    private readonly subscriptionsService;
    private readonly whatsAppClient;
    private readonly chatHandler;
    private readonly logger;
    constructor(whisperService: WhisperService, subscriptionsService: UsageTrackingService, whatsAppClient: WhatsAppClientService, chatHandler: ChatHandler);
    handle(msg: WaMediaMessage, userState: WhatsAppUserState): Promise<void>;
}
