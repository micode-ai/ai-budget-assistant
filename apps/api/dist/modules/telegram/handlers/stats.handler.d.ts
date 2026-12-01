import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { BotContext } from '../types';
export declare class StatsHandler {
    private readonly delivery;
    private readonly logger;
    constructor(delivery: ChartDeliveryService);
    handle(ctx: BotContext): Promise<void>;
    handleCallback(ctx: BotContext, payload: string): Promise<void>;
    handleGroupCallback(ctx: BotContext, payload: string): Promise<void>;
    private render;
}
