import { GroupBotService } from '../../groups/group-bot.service';
import { SlackClientService } from '../slack-client.service';
import { SlackUserState } from '../types';
export declare class GroupHandler {
    private readonly groupBot;
    private readonly client;
    constructor(groupBot: GroupBotService, client: SlackClientService);
    handle(args: string, messageTs: string, userState: SlackUserState): Promise<void>;
    handlePick(payload: string, userState: SlackUserState): Promise<void>;
    handleConfirm(draftId: string, userState: SlackUserState): Promise<void>;
    handleCancel(draftId: string, userState: SlackUserState): Promise<void>;
    private caller;
    private send;
}
