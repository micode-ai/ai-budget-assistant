export declare class OAuthTokenRequest {
    grant_type: string;
    code?: string;
    redirect_uri?: string;
    code_verifier?: string;
    refresh_token?: string;
    scope?: string;
    client_id?: string;
    client_secret?: string;
}
export declare class OAuthRevokeRequest {
    token: string;
    token_type_hint?: string;
    client_id?: string;
    client_secret?: string;
}
export declare class OAuthTokenResponse {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token: string;
    scope: string;
    account_ids: string[];
    account_id?: string;
}
export declare class OAuthErrorResponse {
    error: string;
    error_description: string;
}
export declare const OAUTH_ERROR_STATUSES: readonly [400, 401, 404, 429, 503];
export declare const ApiOAuthTokenDocs: () => <TFunction extends Function, Y>(target: TFunction | object, propertyKey?: string | symbol, descriptor?: TypedPropertyDescriptor<Y>) => void;
export declare const ApiOAuthRevokeDocs: () => <TFunction extends Function, Y>(target: TFunction | object, propertyKey?: string | symbol, descriptor?: TypedPropertyDescriptor<Y>) => void;
