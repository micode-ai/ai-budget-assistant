import { AuthenticatedRequest } from '../../common/types';
import { NetWorthService } from './net-worth.service';
export declare class NetWorthController {
    private readonly netWorth;
    constructor(netWorth: NetWorthService);
    get(req: AuthenticatedRequest, exclude?: string): Promise<import("@budget/shared-types").NetWorthResponse>;
}
