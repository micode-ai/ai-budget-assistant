import { WhisperService } from '../../ai/services/whisper.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { SlackClientService } from '../slack-client.service';
import { ChatHandler } from './chat.handler';
import { SlackFile, SlackUserState } from '../types';
export declare class VoiceHandler {
    private readonly whisperService;
    private readonly subscriptionsService;
    private readonly slackClient;
    private readonly chatHandler;
    private readonly logger;
    constructor(whisperService: WhisperService, subscriptionsService: UsageTrackingService, slackClient: SlackClientService, chatHandler: ChatHandler);
    handle(file: SlackFile, userState: SlackUserState): Promise<void>;
}
