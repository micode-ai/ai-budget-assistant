import { IncomesService } from '../../incomes/incomes.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppLinkService } from '../whatsapp-link.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { WhatsAppUserState } from '../types';
export declare class IncomeHandler {
    private readonly incomesService;
    private readonly whatsappClient;
    private readonly chatActionRecorder;
    private readonly linkService;
    private readonly logger;
    constructor(incomesService: IncomesService, whatsappClient: WhatsAppClientService, chatActionRecorder: ChatActionRecorderService, linkService: WhatsAppLinkService);
    handle(args: string, userState: WhatsAppUserState): Promise<void>;
}
