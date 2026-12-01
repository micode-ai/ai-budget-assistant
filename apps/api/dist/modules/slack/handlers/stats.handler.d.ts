import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { SlackClientService } from '../slack-client.service';
import { SlackUserState } from '../types';
export declare class StatsHandler {
    private readonly delivery;
    private readonly client;
    private readonly logger;
    constructor(delivery: ChartDeliveryService, client: SlackClientService);
    handle(userState: SlackUserState): Promise<void>;
    handleCallback(payload: string, userState: SlackUserState): Promise<void>;
    handleGroupCallback(payload: string, userState: SlackUserState): Promise<void>;
    private render;
}
