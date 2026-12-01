import { GroupBotService } from '../../groups/group-bot.service';
import { BotContext } from '../types';
export declare class GroupHandler {
    private readonly groupBot;
    private readonly logger;
    constructor(groupBot: GroupBotService);
    handle(ctx: BotContext): Promise<void>;
    handlePick(ctx: BotContext, payload: string): Promise<void>;
    handleConfirm(ctx: BotContext, draftId: string): Promise<void>;
    handleCancel(ctx: BotContext, draftId: string): Promise<void>;
    private caller;
    private callback;
    private send;
}
