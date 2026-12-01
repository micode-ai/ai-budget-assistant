"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiError = exports.PUBLIC_API_ERROR_CODES = void 0;
const common_1 = require("@nestjs/common");
exports.PUBLIC_API_ERROR_CODES = [
    'invalid_token',
    'grant_inactive',
    'account_encrypted',
    'insufficient_scope',
    'rate_limited',
    'unavailable',
    'validation_failed',
    'viewer_read_only',
    'trip_archived',
    'not_found',
    'conflict',
    'forbidden',
    'method_not_allowed',
    'payload_too_large',
    'bad_request',
    'internal_error',
    'invalid_cursor',
    'idempotency_key_conflict',
    'account_required',
    'account_not_granted',
];
class PublicApiError extends common_1.HttpException {
    constructor(status, code, message, details) {
        const body = { error: details ? { code, message, details } : { code, message } };
        super(body, status);
        this.code = code;
        this.details = details;
        this.message = message;
        this.name = 'PublicApiError';
    }
    toBody() {
        return this.getResponse();
    }
}
exports.PublicApiError = PublicApiError;
//# sourceMappingURL=public-api-error.js.map