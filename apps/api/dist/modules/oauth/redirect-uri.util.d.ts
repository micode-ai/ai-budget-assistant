export declare const MAX_REDIRECT_URIS = 5;
export declare function hasUnsafeUriChars(uri: string): boolean;
export declare function isAllowedRedirectUriShape(uri: string): boolean;
export declare function isAllowedRedirectUri(uri: string): boolean;
export declare function firstRejectedNewRedirectUri(next: readonly string[], stored: readonly string[]): string | null;
