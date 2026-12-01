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
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const Sentry = require("@sentry/node");
const class_validator_1 = require("class-validator");
const account_role_guard_1 = require("../../accounts/guards/account-role.guard");
const trip_archived_guard_1 = require("../../accounts/guards/trip-archived.guard");
const public_api_error_1 = require("../public-api-error");
const public_api_exception_filter_1 = require("./public-api-exception.filter");
jest.mock('@sentry/node', () => {
    const scope = { setUser: jest.fn(), setContext: jest.fn() };
    return {
        __scope: scope,
        withScope: (cb) => cb(scope),
        captureException: jest.fn(),
    };
});
function harness() {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    const req = { method: 'GET', url: '/public/v1/expenses?cursor=abc', user: { id: 'user-1' } };
    const host = {
        switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    };
    return { res, req, host };
}
function run(exception, gateway) {
    const { res, host } = harness();
    new public_api_exception_filter_1.PublicApiExceptionFilter(gateway).catch(exception, host);
    return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}
function ctxFor(req) {
    return { switchToHttp: () => ({ getRequest: () => req }) };
}
class Dto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], Dto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], Dto.prototype, "description", void 0);
describe('PublicApiExceptionFilter', () => {
    beforeEach(() => jest.clearAllMocks());
    it('passes a PublicApiError through with its status, code, message and details', () => {
        const out = run(new public_api_error_1.PublicApiError(403, 'insufficient_scope', 'Missing scope', { required: ['expenses:write'] }));
        expect(out).toEqual({
            status: 403,
            body: { error: { code: 'insufficient_scope', message: 'Missing scope', details: { required: ['expenses:write'] } } },
        });
    });
    it('omits details when there are none', () => {
        expect(run(new public_api_error_1.PublicApiError(401, 'invalid_token', 'Invalid token')).body).toEqual({
            error: { code: 'invalid_token', message: 'Invalid token' },
        });
    });
    it('turns a real ValidationPipe failure into validation_failed with details.fields per property', async () => {
        const pipe = new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true });
        const meta = { type: 'body', metatype: Dto };
        const err = await pipe.transform({ amount: 'x', description: 'ok', nope: 1 }, meta).catch((e) => e);
        expect(err).toBeInstanceOf(common_1.BadRequestException);
        const out = run(err);
        expect(out.status).toBe(400);
        expect(out.body.error.code).toBe('validation_failed');
        expect(out.body.error.details.fields).toEqual({
            amount: ['amount must be a number conforming to the specified constraints'],
            nope: ['property nope should not exist'],
        });
    });
    it('maps a plain 400 (e.g. ParseUUIDPipe) to validation_failed without fields', () => {
        const out = run(new common_1.BadRequestException('Validation failed (uuid is expected)'));
        expect(out).toEqual({ status: 400, body: { error: { code: 'validation_failed', message: 'Validation failed (uuid is expected)' } } });
    });
    it("maps ViewerBlockGuard's real 403 to viewer_read_only", () => {
        let err;
        try {
            new account_role_guard_1.ViewerBlockGuard().canActivate(ctxFor({ accountRole: 'viewer' }));
        }
        catch (e) {
            err = e;
        }
        expect(run(err)).toEqual({ status: 403, body: { error: { code: 'viewer_read_only', message: expect.any(String) } } });
    });
    it("maps TripArchivedGuard's real 403 to trip_archived", async () => {
        const prisma = { account: { findUnique: jest.fn().mockResolvedValue({ tripStatus: 'archived' }) } };
        const err = await new trip_archived_guard_1.TripArchivedGuard(prisma).canActivate(ctxFor({ accountId: 'a' })).catch((e) => e);
        expect(run(err)).toEqual({ status: 403, body: { error: { code: 'trip_archived', message: expect.any(String) } } });
    });
    it('maps other HttpExceptions by status', () => {
        expect(run(new common_1.NotFoundException('Expense not found')).body).toEqual({ error: { code: 'not_found', message: 'Expense not found' } });
        expect(run(new common_1.UnauthorizedException()).body.error.code).toBe('invalid_token');
        expect(run(new common_1.ForbiddenException('nope')).body.error.code).toBe('forbidden');
        expect(run(new common_1.ConflictException('dup')).body.error.code).toBe('conflict');
        expect(run(new common_1.HttpException('slow', 429)).body.error.code).toBe('rate_limited');
    });
    it('genericises the message of every non-PublicApiError 5xx (toPublicError)', () => {
        expect(run(new common_1.HttpException('redis at 10.0.0.5 refused', 503))).toEqual({
            status: 503,
            body: { error: { code: 'unavailable', message: 'Temporarily unavailable' } },
        });
        expect(run(new common_1.HttpException('upstream db host x', 502))).toEqual({
            status: 502,
            body: { error: { code: 'internal_error', message: 'Internal server error' } },
        });
        expect(run(new common_1.HttpException({ message: 'pool exhausted' }, 504)).body.error.message).toBe('Internal server error');
        expect(run(new public_api_error_1.PublicApiError(503, 'unavailable', 'Try again shortly')).body.error.message).toBe('Try again shortly');
    });
    it('answers an unknown error with a generic 500 internal_error, never leaking its message, and reports it to Sentry', () => {
        const gw = { emitError: jest.fn() };
        const boom = new Error('relation "secret_table" does not exist');
        const out = run(boom, gw);
        expect(out).toEqual({ status: 500, body: { error: { code: 'internal_error', message: 'Internal server error' } } });
        expect(Sentry.captureException).toHaveBeenCalledWith(boom);
        expect(Sentry.__scope.setUser).toHaveBeenCalledWith({ id: 'user-1' });
        expect(gw.emitError).toHaveBeenCalledTimes(1);
        expect(gw.emitError.mock.calls[0][0].message).toContain('500 GET /public/v1/expenses');
        expect(gw.emitError.mock.calls[0][0].message).not.toContain('cursor');
    });
    it('reports an unexpected 5xx HttpException to Sentry too', () => {
        const err = new common_1.HttpException('bad gateway', 502);
        run(err);
        expect(Sentry.captureException).toHaveBeenCalledWith(err);
    });
    it('does not report the expected 503 unavailable (a Redis blip) to Sentry or the admin feed', () => {
        const gw = { emitError: jest.fn() };
        const out = run(new public_api_error_1.PublicApiError(503, 'unavailable', 'Temporarily unavailable'), gw);
        expect(out.status).toBe(503);
        expect(Sentry.captureException).not.toHaveBeenCalled();
        expect(gw.emitError).not.toHaveBeenCalled();
    });
    it('does not report 4xx to Sentry', () => {
        run(new common_1.NotFoundException());
        run(new public_api_error_1.PublicApiError(401, 'invalid_token', 'x'));
        expect(Sentry.captureException).not.toHaveBeenCalled();
    });
    it('survives an absent admin gateway', () => {
        expect(() => run(new Error('x'))).not.toThrow();
    });
});
//# sourceMappingURL=public-api-exception.filter.spec.js.map