import type { Response } from 'express';
import { AuthenticatedRequest } from '../../common/types';
import { InboundMailAddressService } from './inbound-mail-address.service';
import { InboundReceiptService } from './inbound-receipt.service';
import type { InboundMailAddressResponse, InboundReceiptCountResponse, InboundReceiptDetail, InboundReceiptListItem } from '@budget/shared-types';
export declare class InboundMailController {
    private readonly addresses;
    private readonly receipts;
    constructor(addresses: InboundMailAddressService, receipts: InboundReceiptService);
    getAddress(req: AuthenticatedRequest): Promise<InboundMailAddressResponse | null>;
    createAddress(req: AuthenticatedRequest): Promise<InboundMailAddressResponse>;
    setTarget(req: AuthenticatedRequest, body: unknown): Promise<InboundMailAddressResponse>;
    rotate(req: AuthenticatedRequest): Promise<InboundMailAddressResponse>;
    disable(req: AuthenticatedRequest): Promise<void>;
    list(req: AuthenticatedRequest, query: unknown): Promise<InboundReceiptListItem[]>;
    count(req: AuthenticatedRequest): Promise<InboundReceiptCountResponse>;
    detail(req: AuthenticatedRequest, id: string): Promise<InboundReceiptDetail>;
    document(req: AuthenticatedRequest, id: string, res: Response): Promise<void>;
    confirm(req: AuthenticatedRequest, id: string, body: unknown): Promise<void>;
    dismiss(req: AuthenticatedRequest, id: string): Promise<void>;
    retry(req: AuthenticatedRequest, id: string): Promise<InboundReceiptDetail>;
}
