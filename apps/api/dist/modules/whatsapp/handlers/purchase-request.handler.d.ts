import { PurchaseRequestsService } from '../../purchase-requests/purchase-requests.service';
import { WhatsAppClientService } from '../whatsapp-client.service';
import { WhatsAppUserState } from '../types';
export declare class PurchaseRequestHandler {
    private readonly purchaseRequestsService;
    private readonly whatsappClient;
    private readonly logger;
    constructor(purchaseRequestsService: PurchaseRequestsService, whatsappClient: WhatsAppClientService);
    handleCallback(action: string, requestId: string, userState: WhatsAppUserState): Promise<void>;
}
