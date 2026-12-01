import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { WhatsAppBotService } from './whatsapp-bot.service';
export declare class WhatsAppBotController {
    private readonly botService;
    private readonly logger;
    private readonly verifyToken;
    private readonly appSecret;
    constructor(botService: WhatsAppBotService, config: ConfigService);
    verify(mode: string, token: string, challenge: string, res: Response): Promise<void>;
    handle(req: Request, res: Response): Promise<void>;
}
