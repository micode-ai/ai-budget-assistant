import { AuthenticatedRequest } from '../../common/types';
import { AccountGroupsService } from './account-groups.service';
import { AllAccountsService } from './all-accounts.service';
import { UpsertAccountGroupBody } from './dto/account-groups.dto';
export declare class AccountGroupsController {
    private readonly groups;
    private readonly allAccounts;
    constructor(groups: AccountGroupsService, allAccounts: AllAccountsService);
    list(req: AuthenticatedRequest): Promise<import("@budget/shared-types").AccountGroupDto[]>;
    create(req: AuthenticatedRequest, dto: UpsertAccountGroupBody): Promise<import("@budget/shared-types").AccountGroupDto>;
    analytics(req: AuthenticatedRequest, id: string, start?: string, end?: string): Promise<import("@budget/shared-types").AllAccountsAnalyticsResponse>;
    update(req: AuthenticatedRequest, id: string, dto: UpsertAccountGroupBody): Promise<import("@budget/shared-types").AccountGroupDto>;
    remove(req: AuthenticatedRequest, id: string): Promise<void>;
}
