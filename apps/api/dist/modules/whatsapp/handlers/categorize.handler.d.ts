import Redis from 'ioredis';
import { CategorizeBotService } from '../../ai/services/categorize-bot.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';
export declare class CategorizeHandler {
    private readonly categorizeBotService;
    private readonly whatsAppClient;
    private readonly redis;
    private readonly logger;
    constructor(categorizeBotService: CategorizeBotService, whatsAppClient: WhatsAppClientService, redis: Redis);
    handle(userState: WhatsAppUserState): Promise<void>;
    handleYes(stepIndex: number, userState: WhatsAppUserState): Promise<void>;
    handleNo(stepIndex: number, userState: WhatsAppUserState): Promise<void>;
    handleStop(stepIndex: number, userState: WhatsAppUserState): Promise<void>;
    private handleStep;
    private presentStep;
    private finish;
}
