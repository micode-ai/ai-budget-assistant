import { AuthenticatedRequest } from '../../common/types';
import { OAuthGrantsService } from './oauth-grants.service';
export declare class ConnectedAppsController {
    private readonly grants;
    constructor(grants: OAuthGrantsService);
    list(req: AuthenticatedRequest): Promise<import("./oauth-grants.service").ConnectedAppRow[]>;
    disconnect(req: AuthenticatedRequest, grantId: string): Promise<void>;
    removeAccount(req: AuthenticatedRequest, grantId: string, accountId: string): Promise<void>;
}
