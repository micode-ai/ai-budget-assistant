import type { OAuthGrant, OAuthRevokedBy } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { PublicScope } from './oauth-scopes';
export interface ConnectedAppAccountRow {
    id: string;
    name: string | null;
    type: string;
    active: boolean;
    reason: 'role' | 'encrypted' | 'archived' | null;
}
export interface ConnectedAppRow {
    grantId: string;
    isGrantor: boolean;
    app: {
        name: string;
        logoUrl: string | null;
        homepageUrl: string | null;
        isVerified: boolean;
        status: string;
        registeredByAssistant: boolean;
    };
    accounts: ConnectedAppAccountRow[];
    account: {
        id: string;
        name: string;
    };
    scopes: string[];
    connectedBy: {
        id: string;
        name: string;
    };
    connectedAt: Date;
    lastUsedAt: Date | null;
}
export declare class OAuthGrantsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    replaceActive(clientDbId: string, userId: string, accountIds: string[], scopes: PublicScope[]): Promise<{
        grant: OAuthGrant;
        isNew: boolean;
        addedAccountIds: string[];
    }>;
    revoke(grantId: string, by: OAuthRevokedBy): Promise<void>;
    removeAccounts(grantId: string, accountIds: string[]): Promise<{
        revoked: boolean;
    }>;
    listConnectedApps(userId: string): Promise<ConnectedAppRow[]>;
    disconnectAsUser(userId: string, grantId: string): Promise<void>;
    removeAccountAsUser(userId: string, grantId: string, accountId: string): Promise<void>;
    private replaceOn;
}
