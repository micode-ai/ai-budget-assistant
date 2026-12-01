import { IncomesService } from '../../incomes/incomes.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { TelegramLinkService } from '../telegram-link.service';
import { BotContext } from '../types';
export declare class IncomeHandler {
    private readonly incomesService;
    private readonly chatActionRecorder;
    private readonly linkService;
    private readonly logger;
    constructor(incomesService: IncomesService, chatActionRecorder: ChatActionRecorderService, linkService: TelegramLinkService);
    handle(ctx: BotContext): Promise<void>;
}
