import type { AccountRole, AccountType, Prisma, TripStatus } from '@prisma/client';
import type { PrismaService } from '../../database/prisma.service';
export declare const GRANTING_ROLES: ReadonlySet<string>;
export interface GrantAccountState {
    id: string;
    name: string;
    type: AccountType;
    currencyCode: string;
    encryptionTier: number;
    tripStatus: TripStatus | null;
    role: AccountRole | null;
}
export type GrantAccountReason = 'role' | 'encrypted' | 'archived';
export declare function grantAccountStatus(s: GrantAccountState): {
    active: boolean;
    reason: GrantAccountReason | null;
};
export declare function grantAccountAccess(s: GrantAccountState, scopes: readonly string[]): 'read' | 'read_write';
export declare function loadGrantAccountStates(db: PrismaService | Prisma.TransactionClient, grantId: string, grantorId: string): Promise<GrantAccountState[]>;
export declare function dropAccountFromGrants(tx: Prisma.TransactionClient, accountId: string): Promise<void>;
