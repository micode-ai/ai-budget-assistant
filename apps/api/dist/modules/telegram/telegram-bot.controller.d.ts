import { Request, Response } from 'express';
import { TelegramBotService } from './telegram-bot.service';
export declare class TelegramBotController {
    private readonly botService;
    constructor(botService: TelegramBotService);
    handleWebhook(req: Request, res: Response): Promise<void>;
}
