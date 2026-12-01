export declare const APP_PLATFORMS: readonly ["ios", "android"];
export type AppPlatformValue = typeof APP_PLATFORMS[number];
export declare class CreateAppVersionDto {
    platform: AppPlatformValue;
    latestVersion: string;
    minSupportedVersion: string;
    releaseNotes?: Record<string, string>;
    storeUrl: string;
    publishedAt?: string;
}
export declare class UpdateAppVersionDto {
    platform?: AppPlatformValue;
    latestVersion?: string;
    minSupportedVersion?: string;
    releaseNotes?: Record<string, string>;
    storeUrl?: string;
    publishedAt?: string;
}
export declare class CheckAppVersionQueryDto {
    platform: AppPlatformValue;
    version: string;
}
