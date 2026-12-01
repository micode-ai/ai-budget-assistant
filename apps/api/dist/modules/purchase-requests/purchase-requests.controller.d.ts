import { PurchaseRequestsService } from './purchase-requests.service';
import type { AuthenticatedRequest } from '../../common/types/index';
import { CreatePurchaseRequestApiDto, UpdatePurchaseRequestApiDto, VotePurchaseRequestApiDto, UpdateApprovalRuleApiDto } from './dto';
export declare class PurchaseRequestsController {
    private readonly svc;
    constructor(svc: PurchaseRequestsService);
    updateApprovalRule(req: AuthenticatedRequest, dto: UpdateApprovalRuleApiDto): Promise<void>;
    getPendingCount(req: AuthenticatedRequest): Promise<number>;
    findAll(req: AuthenticatedRequest, status?: string): Promise<import("@budget/shared-types").PurchaseRequest[]>;
    create(req: AuthenticatedRequest, dto: CreatePurchaseRequestApiDto): Promise<import("@budget/shared-types").PurchaseRequest>;
    findOne(req: AuthenticatedRequest, id: string): Promise<import("@budget/shared-types").PurchaseRequest>;
    vote(req: AuthenticatedRequest, id: string, dto: VotePurchaseRequestApiDto): Promise<import("@budget/shared-types").PurchaseRequest>;
    convert(req: AuthenticatedRequest, id: string): Promise<{
        expenseId: string;
    }>;
    markPurchased(req: AuthenticatedRequest, id: string): Promise<void>;
    updateRequest(req: AuthenticatedRequest, id: string, dto: UpdatePurchaseRequestApiDto): Promise<import("@budget/shared-types").PurchaseRequest>;
    cancel(req: AuthenticatedRequest, id: string): Promise<void>;
}
