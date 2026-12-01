import { RestoreCredentialsService } from './restore-credentials.service';
import { VerifyRestoreAuthenticationDto } from './dto';
export declare class RestoreCredentialAuthController {
    private readonly service;
    constructor(service: RestoreCredentialsService);
    getOptions(): Promise<import("@simplewebauthn/server").PublicKeyCredentialRequestOptionsJSON>;
    verify(dto: VerifyRestoreAuthenticationDto): Promise<{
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
}
