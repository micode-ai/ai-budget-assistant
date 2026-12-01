import { PurchaseRequestsService } from '../../purchase-requests/purchase-requests.service';
import { BotContext } from '../types';
export declare class PurchaseRequestHandler {
    private readonly purchaseRequestsService;
    private readonly logger;
    constructor(purchaseRequestsService: PurchaseRequestsService);
    handleCallback(ctx: BotContext, action: string, requestId: string): Promise<void>;
}
