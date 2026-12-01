import { HttpException } from '@nestjs/common';
import type { PublicScope } from '../oauth-scopes';
export declare const DCR_CLIENT_NAME_MAX = 80;
export declare const DCR_GRANT_TYPES: readonly ["authorization_code", "refresh_token"];
export type DcrGrantType = (typeof DCR_GRANT_TYPES)[number];
export type RegistrationErrorCode = 'invalid_redirect_uri' | 'invalid_client_metadata';
export declare class RegistrationError extends HttpException {
    readonly code: RegistrationErrorCode;
    constructor(code: RegistrationErrorCode, description: string);
}
export interface RegistrationRequest {
    clientName: string;
    redirectUris: string[];
    clientUri: string | null;
    logoUri: string | null;
    grantTypes: DcrGrantType[];
    scopes: PublicScope[];
}
export interface RegistrationResponse {
    client_id: string;
    client_id_issued_at: number;
    client_name: string;
    client_uri?: string;
    logo_uri?: string;
    redirect_uris: string[];
    grant_types: DcrGrantType[];
    response_types: ['code'];
    token_endpoint_auth_method: 'none';
    scope: string;
}
export declare function isLookalikeClientName(name: string): boolean;
export declare function parseRegistrationRequest(body: unknown): RegistrationRequest;
