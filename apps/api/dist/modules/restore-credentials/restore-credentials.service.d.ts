import type { RegistrationResponseJSON, AuthenticationResponseJSON } from '@simplewebauthn/server';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { AuthService } from '../auth/auth.service';
export declare class RestoreCredentialsService {
    private readonly prisma;
    private readonly cache;
    private readonly auth;
    private readonly logger;
    private readonly config;
    constructor(prisma: PrismaService, cache: CacheService, auth: AuthService);
    private requireConfig;
    getRegistrationOptions(userId: string, email: string): Promise<import("@simplewebauthn/server").PublicKeyCredentialCreationOptionsJSON>;
    verifyRegistration(userId: string, response: RegistrationResponseJSON): Promise<{
        ok: true;
    }>;
    private upsertCredential;
    private reconcileExistingCredential;
    getAuthenticationOptions(): Promise<import("@simplewebauthn/server").PublicKeyCredentialRequestOptionsJSON>;
    verifyAuthentication(response: AuthenticationResponseJSON): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            email: string;
            name: string;
            currencyCode: string;
            defaultAccountId: string | undefined;
            isVerified: boolean;
            themeMode: string;
            accentColor: string | null;
            paymentMethod: import(".prisma/client").$Enums.SettleMethod | null;
            paymentHandle: string | null;
        };
        accounts: {
            myRole: import(".prisma/client").$Enums.AccountRole;
            type: import(".prisma/client").$Enums.AccountType;
            id: string;
            name: string;
            currencyCode: string;
            createdAt: Date;
            updatedAt: Date;
            isActive: boolean;
            ownerId: string;
            icon: string | null;
            encryptionEnabled: boolean;
            encryptionTier: number;
            keyRotationNeeded: boolean;
            purchaseApprovalRule: import(".prisma/client").$Enums.ApprovalRule;
            monthAnchorDay: number | null;
            fixedCategoryIds: string[];
            aiImportConsentAt: Date | null;
            tripStartDate: Date | null;
            tripEndDate: Date | null;
            tripStatus: import(".prisma/client").$Enums.TripStatus | null;
        }[];
    }>;
    private readChallenge;
    deleteForUser(userId: string): Promise<void>;
}
