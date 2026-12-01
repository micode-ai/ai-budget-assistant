import { StreamableFile } from '@nestjs/common';
import type { Request } from 'express';
import { ReceiptSplitGuestService } from './receipt-split-guest.service';
import { FlagSplitItemDto } from './dto';
export declare class GuestController {
    private readonly guestService;
    constructor(guestService: ReceiptSplitGuestService);
    private buildModel;
    guestPage(token: string, req: Request): Promise<string>;
    groupPicker(groupToken: string, req: Request): Promise<string>;
    groupConfirm(groupToken: string, seqParam: string, req: Request): Promise<string>;
    guestReceipt(token: string): Promise<StreamableFile>;
    markPaid(token: string, req: Request): Promise<string>;
    flagItem(token: string, dto: FlagSplitItemDto, req: Request): Promise<string>;
}
