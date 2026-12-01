import { TripSettleUpService } from './trip-settle-up.service';
import type { AuthenticatedRequest } from '../../common/types';
import { SettleUpPayDto } from './dto';
export declare class TripSettleUpController {
    private readonly tripSettleUpService;
    constructor(tripSettleUpService: TripSettleUpService);
    getBalances(req: AuthenticatedRequest): Promise<import("@budget/shared-types").SettleUpResponse>;
    createPayment(req: AuthenticatedRequest, dto: SettleUpPayDto): Promise<import("@budget/shared-types").SettleUpPayResponse>;
    confirmPayment(req: AuthenticatedRequest, txnId: string): Promise<{
        id: string;
        createdAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        method: import(".prisma/client").$Enums.SettleMethod | null;
        status: import(".prisma/client").$Enums.SettleStatus;
        accountId: string;
        fromUserId: string;
        toUserId: string;
        confirmedAt: Date | null;
    }>;
}
