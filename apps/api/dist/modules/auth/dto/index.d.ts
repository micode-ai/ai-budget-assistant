export declare class AcquisitionDto {
    src?: string;
    loc?: string;
    lang?: string;
    plan?: string;
    referrerRaw?: string;
}
export declare class RegisterDto {
    email: string;
    password: string;
    name: string;
    currencyCode?: string;
    timezone?: string;
    language?: string;
    referralCode?: string;
    acquisition?: AcquisitionDto;
}
export declare class LoginDto {
    email: string;
    password: string;
}
export declare class RefreshTokenDto {
    refreshToken: string;
}
export declare class ForgotPasswordDto {
    email: string;
}
export declare class ResetPasswordDto {
    email: string;
    code: string;
    newPassword: string;
}
export declare class VerifyEmailDto {
    email: string;
    code: string;
}
export declare class ChangeEmailRequestDto {
    newEmail: string;
    currentPassword: string;
}
export declare class ChangeEmailConfirmDto {
    code: string;
}
export declare class GoogleAuthDto {
    idToken: string;
    language?: string;
    currencyCode?: string;
    referralCode?: string;
    acquisition?: AcquisitionDto;
}
