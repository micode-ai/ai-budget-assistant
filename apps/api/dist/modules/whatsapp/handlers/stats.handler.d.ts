import { ChartDeliveryService } from '../../charts/chart-delivery.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';
export declare class StatsHandler {
    private readonly delivery;
    private readonly client;
    private readonly logger;
    constructor(delivery: ChartDeliveryService, client: WhatsAppClientService);
    handle(userState: WhatsAppUserState): Promise<void>;
    handleCallback(payload: string, userState: WhatsAppUserState): Promise<void>;
    handleGroupCallback(payload: string, userState: WhatsAppUserState): Promise<void>;
    private render;
}
