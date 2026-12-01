import { ChartsService } from './charts.service';
import { ChartChannel, ChartPickerButton, ChartSenderRegistry } from './chart-sender.registry';
import type { ChartRequest } from './chart-types';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
export declare class ChartDeliveryService {
    private readonly charts;
    private readonly registry;
    private readonly subscriptions;
    private readonly logger;
    constructor(charts: ChartsService, registry: ChartSenderRegistry, subscriptions: SubscriptionsService);
    prepare(userId: string, accountId: string, req: ChartRequest, language: string, groupIdx?: number): Promise<{
        ok: true;
        png: Buffer;
        caption: string;
        buttons: ChartPickerButton[][];
    } | {
        ok: false;
        text: string;
    }>;
    pickerFor(userId: string, req: ChartRequest, language: string, groupIdx: number): Promise<ChartPickerButton[][]>;
    deliverPicker(channel: ChartChannel, target: string, userId: string, req: ChartRequest, language: string, groupIdx: number): Promise<void>;
    deliver(channel: ChartChannel, target: string, userId: string, accountId: string, req: ChartRequest, language: string): Promise<void>;
}
