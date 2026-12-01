import { EncryptionService } from './encryption.service';
import { SetupEncryptionDto, EnableAccountEncryptionDto, GrantKeyDto, RotateAccountKeyDto, SetupRecoveryDto, RecoverEncryptionDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class EncryptionController {
    private readonly encryptionService;
    constructor(encryptionService: EncryptionService);
    setupEncryption(req: AuthenticatedRequest, dto: SetupEncryptionDto): Promise<{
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
    getProfile(req: AuthenticatedRequest): Promise<{
        id: string;
        pbkdf2Salt: string;
        publicKeyX25519: string;
        publicKeyEd25519: string;
        wrappedPrivateKeyX25519: string;
        wrappedPrivateKeyEd25519: string;
        keyVersion: number;
        recoveryConfigured: boolean;
    }>;
    resetProfile(req: AuthenticatedRequest): Promise<{
        deleted: boolean;
    }>;
    enableAccountEncryption(req: AuthenticatedRequest, accountId: string, dto: EnableAccountEncryptionDto): Promise<{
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
    getAccountKey(req: AuthenticatedRequest, accountId: string): Promise<{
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
    getAccountEncryptionStatus(req: AuthenticatedRequest, accountId: string): Promise<{
        encryptionEnabled: boolean;
        encryptionTier: number;
        keyVersion: number;
        keyRotationNeeded: boolean;
    }>;
    grantKey(req: AuthenticatedRequest, accountId: string, dto: GrantKeyDto): Promise<{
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
    getPendingGrants(req: AuthenticatedRequest, accountId: string): Promise<{
        userId: string;
        name: string;
        email: string;
        role: import(".prisma/client").$Enums.AccountRole;
        publicKeyX25519: string | null;
        hasEncryptionProfile: boolean;
    }[]>;
    rotateAccountKey(req: AuthenticatedRequest, accountId: string, dto: RotateAccountKeyDto): Promise<{
        keyVersion: number;
    }>;
    getMemberPublicKeys(req: AuthenticatedRequest, accountId: string): Promise<{
        userId: string;
        name: string;
        email: string;
        publicKeyX25519: string;
    }[]>;
    setupRecovery(req: AuthenticatedRequest, dto: SetupRecoveryDto): Promise<{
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
