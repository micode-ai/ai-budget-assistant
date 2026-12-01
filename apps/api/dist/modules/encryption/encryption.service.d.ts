import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { SetupEncryptionDto, EnableAccountEncryptionDto, GrantKeyDto, RotateAccountKeyDto, SetupRecoveryDto, RecoverEncryptionDto } from './dto';
export declare const recoveryRateLimitKey: (email: string) => string;
export declare class EncryptionService {
    private readonly prisma;
    private readonly cache;
    private readonly logger;
    constructor(prisma: PrismaService, cache: CacheService);
    assertAccountAccess(accountId: string, userId: string, requiredRole?: 'owner'): Promise<void>;
    private checkRecoveryRateLimit;
    setupEncryption(userId: string, dto: SetupEncryptionDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        keyVersion: number;
        pbkdf2Salt: string;
        publicKeyX25519: string;
        publicKeyEd25519: string;
        wrappedPrivateKeyX25519: string;
        wrappedPrivateKeyEd25519: string;
        wrappedMasterKeyByRecovery: string | null;
        recoveryKeyHash: string | null;
    }>;
    getProfile(userId: string): Promise<{
        id: string;
        pbkdf2Salt: string;
        publicKeyX25519: string;
        publicKeyEd25519: string;
        wrappedPrivateKeyX25519: string;
        wrappedPrivateKeyEd25519: string;
        keyVersion: number;
        recoveryConfigured: boolean;
    }>;
    enableAccountEncryption(accountId: string, userId: string, dto: EnableAccountEncryptionDto): Promise<{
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
    }>;
    getAccountKey(accountId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        wrappedAccountKey: string;
        wrappedBy: string;
        wrappingMethod: string;
        keyVersion: number;
    }>;
    getAccountEncryptionStatus(accountId: string): Promise<{
        encryptionEnabled: boolean;
        encryptionTier: number;
        keyVersion: number;
        keyRotationNeeded: boolean;
    }>;
    grantKey(accountId: string, userId: string, dto: GrantKeyDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        accountId: string;
        wrappedAccountKey: string;
        wrappedBy: string;
        wrappingMethod: string;
        keyVersion: number;
    }>;
    getPendingGrants(accountId: string): Promise<{
        userId: string;
        name: string;
        email: string;
        role: import(".prisma/client").$Enums.AccountRole;
        publicKeyX25519: string | null;
        hasEncryptionProfile: boolean;
    }[]>;
    rotateAccountKey(accountId: string, userId: string, dto: RotateAccountKeyDto): Promise<{
        keyVersion: number;
    }>;
    getMemberPublicKeys(accountId: string): Promise<{
        userId: string;
        name: string;
        email: string;
        publicKeyX25519: string;
    }[]>;
    setupRecovery(userId: string, dto: SetupRecoveryDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        keyVersion: number;
        pbkdf2Salt: string;
        publicKeyX25519: string;
        publicKeyEd25519: string;
        wrappedPrivateKeyX25519: string;
        wrappedPrivateKeyEd25519: string;
        wrappedMasterKeyByRecovery: string | null;
        recoveryKeyHash: string | null;
    }>;
    resetProfile(userId: string): Promise<{
        deleted: boolean;
    }>;
    recover(dto: RecoverEncryptionDto): Promise<{
        pbkdf2Salt: string;
        publicKeyX25519: string;
        publicKeyEd25519: string;
        wrappedPrivateKeyX25519: string;
        wrappedPrivateKeyEd25519: string;
        wrappedMasterKeyByRecovery: string;
        keyVersion: number;
    }>;
}
