import { Request, Response } from 'express';
import { CacheService } from '../../common/cache/cache.service';
import { SupportTelegramService } from './support-telegram.service';
export declare class SupportTelegramController {
    private readonly service;
    private readonly cache;
    private readonly logger;
    constructor(service: SupportTelegramService, cache: CacheService);
    handleWebhook(req: Request, res: Response): Promise<void>;
}
