import type { AuthenticatedRequest } from '../../common/types';
import type { PublicScope } from '../oauth/oauth-scopes';
export interface PublicApiOAuthContext {
    clientDbId: string;
    clientName: string;
    grantId: string;
    scopes: PublicScope[];
    encryptionTier: number;
    grantAccountIds: string[];
}
export interface PublicApiRequest extends AuthenticatedRequest {
    oauth: PublicApiOAuthContext;
}
