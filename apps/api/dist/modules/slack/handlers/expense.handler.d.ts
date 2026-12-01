import { ExpensesService } from '../../expenses/expenses.service';
import { SlackClientService } from '../slack-client.service';
import { SlackLinkService } from '../slack-link.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { SlackUserState } from '../types';
export declare class ExpenseHandler {
    private readonly expensesService;
    private readonly slackClient;
    private readonly chatActionRecorder;
    private readonly linkService;
    private readonly logger;
    constructor(expensesService: ExpensesService, slackClient: SlackClientService, chatActionRecorder: ChatActionRecorderService, linkService: SlackLinkService);
    handle(args: string, userState: SlackUserState): Promise<void>;
}
