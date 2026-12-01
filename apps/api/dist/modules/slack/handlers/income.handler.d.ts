import { IncomesService } from '../../incomes/incomes.service';
import { SlackClientService } from '../slack-client.service';
import { SlackLinkService } from '../slack-link.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { SlackUserState } from '../types';
export declare class IncomeHandler {
    private readonly incomesService;
    private readonly slackClient;
    private readonly chatActionRecorder;
    private readonly linkService;
    private readonly logger;
    constructor(incomesService: IncomesService, slackClient: SlackClientService, chatActionRecorder: ChatActionRecorderService, linkService: SlackLinkService);
    handle(args: string, userState: SlackUserState): Promise<void>;
}
