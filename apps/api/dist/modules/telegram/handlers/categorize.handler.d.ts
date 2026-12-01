import { CategorizeBotService } from '../../ai/services/categorize-bot.service';
import { CacheService } from '../../../common/cache/cache.service';
import { BotContext } from '../types';
export declare class CategorizeHandler {
    private readonly categorizeBotService;
    private readonly cache;
    private readonly logger;
    constructor(categorizeBotService: CategorizeBotService, cache: CacheService);
    handle(ctx: BotContext): Promise<void>;
    handleYes(ctx: BotContext, stepIndex: number): Promise<void>;
    handleNo(ctx: BotContext, stepIndex: number): Promise<void>;
    handleStop(ctx: BotContext, stepIndex: number): Promise<void>;
    private handleStep;
    private presentStep;
    private finish;
}
