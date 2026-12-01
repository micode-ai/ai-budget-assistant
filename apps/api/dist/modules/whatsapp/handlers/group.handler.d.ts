import { GroupBotService } from '../../groups/group-bot.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';
export declare const escapeWhatsApp: (s: string) => string;
export declare class GroupHandler {
    private readonly groupBot;
    private readonly client;
    private readonly logger;
    constructor(groupBot: GroupBotService, client: WhatsAppClientService);
    handle(args: string, messageId: string, userState: WhatsAppUserState): Promise<void>;
    handlePick(payload: string, userState: WhatsAppUserState): Promise<void>;
    handleConfirm(draftId: string, userState: WhatsAppUserState): Promise<void>;
    handleCancel(draftId: string, userState: WhatsAppUserState): Promise<void>;
    private caller;
    private send;
}
