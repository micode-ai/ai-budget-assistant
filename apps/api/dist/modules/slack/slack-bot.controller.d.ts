import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { SlackBotService } from './slack-bot.service';
export declare class SlackBotController {
    private readonly botService;
    private readonly logger;
    private readonly signingSecret;
    constructor(botService: SlackBotService, config: ConfigService);
    private verify;
    events(req: Request, res: Response): Promise<void>;
    interactivity(req: Request, res: Response): Promise<void>;
}
