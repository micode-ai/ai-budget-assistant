import { InboundMailAddressService } from './inbound-mail-address.service';
import { InboundReceiptService } from './inbound-receipt.service';
import type { InboundRcptResult } from '@budget/shared-types';
export declare class InboundMailInternalController {
    private readonly addresses;
    private readonly receipts;
    constructor(addresses: InboundMailAddressService, receipts: InboundReceiptService);
    rcpt(body: unknown): Promise<{
        result: InboundRcptResult;
    }>;
    messages(body: unknown): Promise<{
        id: string;
    }>;
}
