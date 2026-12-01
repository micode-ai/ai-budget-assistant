import { HttpException } from '@nestjs/common';
export declare const PUBLIC_API_ERROR_CODES: readonly ["invalid_token", "grant_inactive", "account_encrypted", "insufficient_scope", "rate_limited", "unavailable", "validation_failed", "viewer_read_only", "trip_archived", "not_found", "conflict", "forbidden", "method_not_allowed", "payload_too_large", "bad_request", "internal_error", "invalid_cursor", "idempotency_key_conflict", "account_required", "account_not_granted"];
export type PublicApiErrorCode = (typeof PUBLIC_API_ERROR_CODES)[number];
export interface PublicApiErrorBody {
    error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
    };
}
export declare class PublicApiError extends HttpException {
    readonly code: PublicApiErrorCode;
    readonly details?: Record<string, unknown> | undefined;
    wwwAuthenticate?: string;
    retryAfterSec?: number;
    rateLimit?: {
        limit: number;
        remaining: number;
    };
    constructor(status: number, code: PublicApiErrorCode, message: string, details?: Record<string, unknown> | undefined);
    toBody(): PublicApiErrorBody;
}
