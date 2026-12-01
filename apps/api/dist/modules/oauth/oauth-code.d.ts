import type { PublicScope } from './oauth-scopes';
export declare const OAUTH_CODE_TTL_SEC = 600;
export declare function oauthCodeKey(codeHash: string): string;
export interface OAuthCodePayload {
    grantId: string;
    clientDbId: string;
    redirectUri: string;
    codeChallenge: string;
    scopes: PublicScope[];
    resource?: string | null;
}
