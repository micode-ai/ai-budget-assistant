export declare const REDIRECT_URI_MESSAGE = "each redirect URI must be https:// (or http://localhost / http://127.0.0.1 / http://[::1]) without a fragment or whitespace";
export declare class CreateDeveloperAppDto {
    name: string;
    description?: string;
    logoUrl?: string;
    homepageUrl: string;
    privacyPolicyUrl?: string;
    redirectUris: string[];
    isConfidential?: boolean;
}
export declare class UpdateDeveloperAppDto {
    name?: string;
    description?: string;
    logoUrl?: string;
    homepageUrl?: string;
    privacyPolicyUrl?: string;
    redirectUris?: string[];
}
