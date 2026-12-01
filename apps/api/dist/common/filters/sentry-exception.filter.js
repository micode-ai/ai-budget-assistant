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
exports.SentryExceptionFilter = void 0;
exports.asClientHttpException = asClientHttpException;
exports.isExpectedUnavailable = isExpectedUnavailable;
exports.reportServerError = reportServerError;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const Sentry = require("@sentry/node");
let SentryExceptionFilter = class SentryExceptionFilter extends core_1.BaseExceptionFilter {
    constructor(adminGateway) {
        super();
        this.adminGateway = adminGateway;
    }
    catch(exception, host) {
        exception = asClientHttpException(exception);
        const status = exception instanceof common_1.HttpException
            ? exception.getStatus()
            : common_1.HttpStatus.INTERNAL_SERVER_ERROR;
        if (status >= 500 && !isExpectedUnavailable(exception)) {
            reportServerError(exception, status, host.switchToHttp().getRequest(), this.adminGateway);
        }
        super.catch(exception, host);
    }
};
exports.SentryExceptionFilter = SentryExceptionFilter;
exports.SentryExceptionFilter = SentryExceptionFilter = __decorate([
    (0, common_1.Catch)(),
    __param(0, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [Object])
], SentryExceptionFilter);
function asClientHttpException(exception) {
    if (exception instanceof common_1.HttpException || !(exception instanceof Error))
        return exception;
    const { status, statusCode, expose } = exception;
    const code = typeof status === 'number' ? status : statusCode;
    if (expose !== true || typeof code !== 'number' || code < 400 || code >= 500)
        return exception;
    return new common_1.HttpException(exception.message, code);
}
function isExpectedUnavailable(exception) {
    if (!(exception instanceof common_1.HttpException) || exception.getStatus() !== common_1.HttpStatus.SERVICE_UNAVAILABLE)
        return false;
    const body = exception.getResponse();
    if (typeof body !== 'object' || body === null)
        return false;
    if (body.error === 'temporarily_unavailable')
        return true;
    return typeof body.error === 'object' && body.error !== null && body.error.code === 'unavailable';
}
function reportServerError(exception, status, req, adminGateway) {
    Sentry.withScope((scope) => {
        if (req?.user?.id) {
            scope.setUser({ id: req.user.id });
        }
        if (req?.method && req?.url) {
            scope.setContext('request', { method: req.method, url: req.url });
        }
        Sentry.captureException(exception);
    });
    emitToAdmin(exception, status, req, adminGateway);
}
function emitToAdmin(exception, status, req, adminGateway) {
    try {
        const raw = exception instanceof Error ? exception.message : String(exception);
        const route = `${req?.method ?? ''} ${(req?.url ?? '').split('?')[0]}`.trim();
        adminGateway?.emitError({
            message: `${status} ${route}: ${raw}`.slice(0, 200),
            timestamp: new Date().toISOString(),
        });
    }
    catch {
    }
}
//# sourceMappingURL=sentry-exception.filter.js.map