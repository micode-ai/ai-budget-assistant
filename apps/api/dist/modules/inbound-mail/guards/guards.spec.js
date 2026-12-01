"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const testing_1 = require("@nestjs/testing");
const request = require("supertest");
const internal_secret_guard_1 = require("./internal-secret.guard");
const inbound_mail_enabled_guard_1 = require("./inbound-mail-enabled.guard");
const inbound_mail_internal_controller_1 = require("../inbound-mail-internal.controller");
const inbound_mail_address_service_1 = require("../inbound-mail-address.service");
const inbound_receipt_service_1 = require("../inbound-receipt.service");
const config_1 = require("@nestjs/config");
const SECRET = 'a'.repeat(64);
const ctx = (headers, remoteAddress = '172.20.0.5') => ({ switchToHttp: () => ({ getRequest: () => ({ headers, socket: { remoteAddress } }) }) });
const config = (values) => ({ get: (k) => values[k] });
describe('InternalSecretGuard', () => {
    it('accepts the exact secret from a private address', () => {
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET }));
        expect(guard.canActivate(ctx({ 'x-inbound-secret': SECRET }))).toBe(true);
    });
    it('rejects every request when the secret is UNSET, even an empty header', () => {
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({}));
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': '' }))).toThrow(common_1.UnauthorizedException);
        expect(() => guard.canActivate(ctx({}))).toThrow(common_1.UnauthorizedException);
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': 'undefined' }))).toThrow(common_1.UnauthorizedException);
    });
    it('rejects a missing header, a wrong secret and a wrong-length secret', () => {
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET }));
        expect(() => guard.canActivate(ctx({}))).toThrow(common_1.UnauthorizedException);
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': 'b'.repeat(64) }))).toThrow(common_1.UnauthorizedException);
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': 'short' }))).toThrow(common_1.UnauthorizedException);
    });
    it('rejects a request that came through the proxy (X-Forwarded-For / X-Real-IP), even with the right secret', () => {
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET }));
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': SECRET, 'x-forwarded-for': '1.2.3.4' }))).toThrow(common_1.ForbiddenException);
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': SECRET, 'x-real-ip': '1.2.3.4' }))).toThrow(common_1.ForbiddenException);
    });
    it('refuses every request, even the exact secret, when the secret is shorter than 32 characters', () => {
        const short = 'x'.repeat(31);
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: short }));
        expect(() => guard.canActivate(ctx({ 'x-inbound-secret': short }))).toThrow(common_1.UnauthorizedException);
        const exactly32 = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: 'x'.repeat(32) }));
        expect(exactly32.canActivate(ctx({ 'x-inbound-secret': 'x'.repeat(32) }))).toBe(true);
    });
    it('logs a startup warning for a short secret, and for an unset one only while the feature is on', () => {
        const warn = jest.spyOn(common_1.Logger.prototype, 'warn').mockImplementation(() => undefined);
        try {
            new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: 'short' })).onModuleInit();
            expect(warn).toHaveBeenCalledTimes(1);
            warn.mockClear();
            new internal_secret_guard_1.InternalSecretGuard(config({})).onModuleInit();
            expect(warn).not.toHaveBeenCalled();
            new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_ENABLED: 'true' })).onModuleInit();
            expect(warn).toHaveBeenCalledTimes(1);
            warn.mockClear();
            new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET })).onModuleInit();
            expect(warn).not.toHaveBeenCalled();
        }
        finally {
            warn.mockRestore();
        }
    });
    describe('remote address allow-list (socket peer, never a header)', () => {
        const guard = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET }));
        const call = (remote) => () => guard.canActivate(ctx({ 'x-inbound-secret': SECRET }, remote));
        it.each(['10.1.2.3', '172.16.0.1', '172.31.255.254', '192.168.1.9', '::ffff:172.20.0.5'])('allows RFC1918 %s by default', (ip) => {
            expect(call(ip)()).toBe(true);
        });
        it.each(['203.0.113.9', '8.8.8.8', '172.32.0.1', '172.15.255.255', '127.0.0.1', '::1', '2001:db8::1', 'garbage'])('refuses %s with 403 even with the right secret', (ip) => {
            expect(call(ip)).toThrow(common_1.ForbiddenException);
        });
        it('refuses a request with no socket address at all', () => {
            const noSocket = { switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-inbound-secret': SECRET } }) }) };
            expect(() => guard.canActivate(noSocket)).toThrow(common_1.ForbiddenException);
        });
        it('honours INBOUND_MAIL_INTERNAL_CIDR (comma separated, replaces the default)', () => {
            const custom = new internal_secret_guard_1.InternalSecretGuard(config({ INBOUND_MAIL_SHARED_SECRET: SECRET, INBOUND_MAIL_INTERNAL_CIDR: '172.28.5.0/24, 10.9.0.0/16' }));
            const ok = (ip) => custom.canActivate(ctx({ 'x-inbound-secret': SECRET }, ip));
            expect(ok('172.28.5.77')).toBe(true);
            expect(ok('10.9.200.1')).toBe(true);
            expect(() => ok('172.28.6.1')).toThrow(common_1.ForbiddenException);
            expect(() => ok('192.168.1.1')).toThrow(common_1.ForbiddenException);
        });
        it('falls back to the default (not to allow-all) when the configured CIDR is garbage', () => {
            const { list, invalid } = (0, internal_secret_guard_1.buildInternalBlockList)('not-a-cidr, 1.2.3.4/99');
            expect(invalid).toEqual(['not-a-cidr', '1.2.3.4/99']);
            expect(list.check('10.0.0.1', 'ipv4')).toBe(true);
            expect(list.check('203.0.113.9', 'ipv4')).toBe(false);
        });
    });
});
describe('InternalSecretGuard on the internal controller (real HTTP routing)', () => {
    let app;
    const addresses = { checkRcpt: jest.fn().mockResolvedValue('accept') };
    const receipts = { ingest: jest.fn().mockResolvedValue({ id: 'r1' }) };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [inbound_mail_internal_controller_1.InboundMailInternalController],
            providers: [
                internal_secret_guard_1.InternalSecretGuard,
                {
                    provide: config_1.ConfigService,
                    useValue: config({ INBOUND_MAIL_SHARED_SECRET: SECRET, INBOUND_MAIL_INTERNAL_CIDR: '127.0.0.0/8,::1/128' }),
                },
                { provide: inbound_mail_address_service_1.InboundMailAddressService, useValue: addresses },
                { provide: inbound_receipt_service_1.InboundReceiptService, useValue: receipts },
            ],
        }).compile();
        app = moduleRef.createNestApplication();
        app.setGlobalPrefix('api/v1');
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    beforeEach(() => jest.clearAllMocks());
    it.each([
        '/api/v1/internal/inbound-mail/rcpt',
        '/API/V1/INTERNAL/INBOUND-MAIL/RCPT',
        '/api/v1/Internal/Inbound-Mail/Rcpt',
        '/api/v1/internal/inbound-mail/rcpt/',
    ])('%s never reaches the handler without the secret', async (path) => {
        const res = await request(app.getHttpServer()).post(path).send({ token: 'abcdefghijklmnop', remoteIp: '1.2.3.4' });
        expect(res.status).toBe(401);
        expect(addresses.checkRcpt).not.toHaveBeenCalled();
    });
    it.each(['/api/v1/internal/inbound-mail/messages', '/API/V1/INTERNAL/INBOUND-MAIL/MESSAGES'])('%s is guarded too', async (path) => {
        const res = await request(app.getHttpServer()).post(path).send({});
        expect(res.status).toBe(401);
        expect(receipts.ingest).not.toHaveBeenCalled();
    });
    it('a wrong secret is 401 and a proxied request is 403, before the handler', async () => {
        const wrong = await request(app.getHttpServer())
            .post('/api/v1/internal/inbound-mail/messages')
            .set('x-inbound-secret', 'b'.repeat(64))
            .send({});
        expect(wrong.status).toBe(401);
        const proxied = await request(app.getHttpServer())
            .post('/api/v1/internal/inbound-mail/messages')
            .set('x-inbound-secret', SECRET)
            .set('x-forwarded-for', '1.2.3.4')
            .send({});
        expect(proxied.status).toBe(403);
        expect(receipts.ingest).not.toHaveBeenCalled();
    });
});
describe('InboundMailEnabledGuard (INBOUND_MAIL_ENABLED, default OFF)', () => {
    it.each([undefined, '', 'false', '0', 'yes', '1'])('404s when the flag is %p', (value) => {
        const guard = new inbound_mail_enabled_guard_1.InboundMailEnabledGuard(config({ INBOUND_MAIL_ENABLED: value }));
        expect(() => guard.canActivate()).toThrow(common_1.NotFoundException);
    });
    it('passes only for the literal "true"', () => {
        expect(new inbound_mail_enabled_guard_1.InboundMailEnabledGuard(config({ INBOUND_MAIL_ENABLED: 'true' })).canActivate()).toBe(true);
        expect(new inbound_mail_enabled_guard_1.InboundMailEnabledGuard(config({ INBOUND_MAIL_ENABLED: ' TRUE ' })).canActivate()).toBe(true);
    });
});
//# sourceMappingURL=guards.spec.js.map