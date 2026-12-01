import { ReceiptSplitService } from './receipt-split.service';
import { CreateSplitDto, ReassignSplitItemDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class ReceiptSplitController {
    private readonly receiptSplitService;
    constructor(receiptSplitService: ReceiptSplitService);
    recentParticipants(req: AuthenticatedRequest, limit?: string): Promise<import("@budget/shared-types").RecentSplitParticipantsResponse>;
    create(req: AuthenticatedRequest, id: string, dto: CreateSplitDto): Promise<import("@budget/shared-types").SplitStateResponse>;
    get(req: AuthenticatedRequest, id: string): Promise<import("@budget/shared-types").SplitStateResponse>;
    confirm(req: AuthenticatedRequest, id: string, participantId: string): Promise<import("@budget/shared-types").SplitParticipantState>;
    cancel(req: AuthenticatedRequest, id: string): Promise<{
        success: true;
    }>;
    resolveFlag(req: AuthenticatedRequest, id: string, flagId: string): Promise<{
        success: true;
    }>;
    reassignItem(req: AuthenticatedRequest, id: string, itemId: string, dto: ReassignSplitItemDto): Promise<import("@budget/shared-types").SplitStateResponse>;
}
