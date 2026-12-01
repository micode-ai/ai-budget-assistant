import { ReferralsService } from './referrals.service';
import type { AuthenticatedRequest } from '../../common/types';
export declare class ReferralsController {
    private readonly referralsService;
    constructor(referralsService: ReferralsService);
    getMyCode(req: AuthenticatedRequest): Promise<{
        code: string;
    }>;
    getStats(req: AuthenticatedRequest): Promise<{
        referralCode: string;
        totalReferrals: number;
        qualifiedReferrals: number;
        pendingReferrals: number;
        bonusAiRequests: number;
        nextMilestone: {
            count: number;
            reward: string;
        } | null;
    }>;
    getList(req: AuthenticatedRequest): Promise<{
        id: string;
        referredName: string;
        status: import(".prisma/client").$Enums.ReferralStatus;
        createdAt: string;
        qualifiedAt: string | null;
    }[]>;
}
