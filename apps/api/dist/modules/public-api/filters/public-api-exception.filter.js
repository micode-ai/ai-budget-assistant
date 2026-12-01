"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PublicApiExceptionFilter = void 0;
exports.toPublicError = toPublicError;
const common_1 = require("@nestjs/common");
const sentry_exception_filter_1 = require("../../../common/filters/sentry-exception.filter");
const public_api_error_1 = require("../public-api-error");
const VIEWER_BLOCK_MESSAGE = 'Viewers cannot modify data';
const TRIP_ARCHIVED_MESSAGE = 'This trip is archived and can no longer be modified';
const CODE_BY_STATUS = {
    400: 'validation_failed',
    401: 'invalid_token',
    403: 'forbidden',
    404: 'not_found',
    405: 'method_not_allowed',
    409: 'conflict',
    413: 'payload_too_large',
    429: 'rate_limited',
    503: 'unavailable',
};
const GENERIC_500 = 'Internal server error';
const GENERIC_503 = 'Temporarily unavailable';
let PublicApiExceptionFilter = class PublicApiExceptionFilter {
    constructor(adminGateway) {
        this.adminGateway = adminGateway;
    }
    catch(exception, host) {
        const http = host.switchToHttp();
        const res = http.getResponse();
        const { status, body } = toPublicError(exception);
        if (status >= 500 && !(0, sentry_exception_filter_1.isExpectedUnavailable)(exception)) {
            (0, sentry_exception_filter_1.reportServerError)(exception, status, http.getRequest(), this.adminGateway);
        }
        res.status(status).json(body);
    }
};
exports.PublicApiExceptionFilter = PublicApiExceptionFilter;
exports.PublicApiExceptionFilter = PublicApiExceptionFilter = __decorate([
    (0, common_1.Catch)(),
    __param(0, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [Object])
], PublicApiExceptionFilter);
function toPublicError(exception) {
    if (exception instanceof public_api_error_1.PublicApiError) {
        return { status: exception.getStatus(), body: exception.toBody() };
    }
    if (!(exception instanceof common_1.HttpException)) {
        return { status: 500, body: errorBody('internal_error', GENERIC_500) };
    }
    const status = exception.getStatus();
    const raw = exception.getResponse();
    const rawMessage = typeof raw === 'string' ? raw : raw?.message;
    if (status === 400 && Array.isArray(rawMessage)) {
        return {
            status,
            body: errorBody('validation_failed', 'The request is invalid.', { fields: groupByField(rawMessage.map(String)) }),
        };
    }
    const message = typeof rawMessage === 'string' && rawMessage ? rawMessage : exception.message;
    if (status === 403 && message === VIEWER_BLOCK_MESSAGE) {
        return { status, body: errorBody('viewer_read_only', 'The connected user can only view this account.') };
    }
    if (status === 403 && message === TRIP_ARCHIVED_MESSAGE) {
        return { status, body: errorBody('trip_archived', 'This trip is archived and can no longer be modified.') };
    }
    if (status >= 500) {
        return status === 503
            ? { status, body: errorBody('unavailable', GENERIC_503) }
            : { status, body: errorBody('internal_error', GENERIC_500) };
    }
    const code = CODE_BY_STATUS[status] ?? 'bad_request';
    return { status, body: errorBody(code, message) };
}
function errorBody(code, message, details) {
    return { error: details ? { code, message, details } : { code, message } };
}
function groupByField(messages) {
    const out = {};
    for (const m of messages) {
        const field = /^property (\S+) should not exist$/.exec(m)?.[1] ?? m.split(' ')[0] ?? '_';
        (out[field] ??= []).push(m);
    }
    return out;
}
//# sourceMappingURL=public-api-exception.filter.js.map