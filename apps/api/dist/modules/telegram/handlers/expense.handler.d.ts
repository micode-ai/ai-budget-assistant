import { ExpensesService } from '../../expenses/expenses.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { TelegramLinkService } from '../telegram-link.service';
import { BotContext } from '../types';
export declare class ExpenseHandler {
    private readonly expensesService;
    private readonly chatActionRecorder;
    private readonly linkService;
    private readonly logger;
    constructor(expensesService: ExpensesService, chatActionRecorder: ChatActionRecorderService, linkService: TelegramLinkService);
    handle(ctx: BotContext): Promise<void>;
}
