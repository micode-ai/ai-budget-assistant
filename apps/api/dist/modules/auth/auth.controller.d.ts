import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshTokenDto, ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto, ChangeEmailRequestDto, ChangeEmailConfirmDto, GoogleAuthDto } from './dto';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(dto: RegisterDto): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            email: string;
            name: string;
            currencyCode: string;
            defaultAccountId: string;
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
    login(req: {
        ip?: string;
    }, dto: LoginDto): Promise<{
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            email: string;
            name: string;
            currencyCode: string;
            defaultAccountId: string | null;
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
    refreshToken(dto: RefreshTokenDto): Promise<{
        accessToken: string;
        refreshToken: string;
    }>;
    forgotPassword(dto: ForgotPasswordDto): Promise<{
        message: string;
    }>;
    resetPassword(dto: ResetPasswordDto): Promise<{
        message: string;
    }>;
    verifyEmail(dto: VerifyEmailDto): Promise<{
        message: string;
        accessToken: string;
        refreshToken: string;
        user: {
            id: string;
            email: string;
            name: string;
            currencyCode: string;
            defaultAccountId: string | null;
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
    resendVerification(dto: ForgotPasswordDto): Promise<{
        message: string;
    }>;
    googleLogin(dto: GoogleAuthDto): Promise<{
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
    changeEmailRequest(req: any, dto: ChangeEmailRequestDto): Promise<{
        message: string;
    }>;
    changeEmailConfirm(req: any, dto: ChangeEmailConfirmDto): Promise<{
        message: string;
        accessToken: string;
        refreshToken: string;
    }>;
}
