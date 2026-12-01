"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const testing_1 = require("@nestjs/testing");
const throttler_1 = require("@nestjs/throttler");
const request = require("supertest");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const users_controller_1 = require("./users.controller");
const users_service_1 = require("./users.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const telegram_link_service_1 = require("../telegram/telegram-link.service");
const telegram_bot_service_1 = require("../telegram/telegram-bot.service");
const whatsapp_link_service_1 = require("../whatsapp/whatsapp-link.service");
const slack_link_service_1 = require("../slack/slack-link.service");
const cache_service_1 = require("../../common/cache/cache.service");
const voice_digest_service_1 = require("../voice-digest/voice-digest.service");
function makeController(update = jest.fn()) {
    const usersService = {
        update,
        findById: jest.fn(),
        updateLastSync: jest.fn().mockResolvedValue(null),
    };
    const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
    return { controller, usersService, update };
}
const req = { user: { id: 'u1' } };
describe('UsersController.updateProfile theme prefs', () => {
    it('rejects an invalid accentColor', async () => {
        const { controller } = makeController();
        await expect(controller.updateProfile(req, { accentColor: 'red' })).rejects.toBeInstanceOf(common_1.BadRequestException);
    });
    it('rejects an invalid themeMode', async () => {
        const { controller } = makeController();
        await expect(controller.updateProfile(req, { themeMode: 'blue' })).rejects.toBeInstanceOf(common_1.BadRequestException);
    });
    it('accepts a valid themeMode + accentColor and returns them', async () => {
        const update = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            contributeCommunityPrices: false, themeMode: 'dark', accentColor: '#AABBCC',
        });
        const { controller } = makeController(update);
        const res = await controller.updateProfile(req, { themeMode: 'dark', accentColor: '#AABBCC' });
        expect(update).toHaveBeenCalledWith('u1', { themeMode: 'dark', accentColor: '#AABBCC' });
        expect(res.themeMode).toBe('dark');
        expect(res.accentColor).toBe('#AABBCC');
    });
    it('accepts accentColor null (reset to default)', async () => {
        const update = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            contributeCommunityPrices: false, themeMode: 'system', accentColor: null,
        });
        const { controller } = makeController(update);
        const res = await controller.updateProfile(req, { accentColor: null });
        expect(update).toHaveBeenCalledWith('u1', { accentColor: null });
        expect(res.accentColor).toBeNull();
    });
});
describe('UsersController.updateProfile real-salary cache', () => {
    function makeWithCache() {
        const update = jest.fn().mockResolvedValue({ id: 'u1', email: 'a@b.c', name: 'A', timezone: 'Europe/Berlin' });
        const usersService = { update, listAccountIds: jest.fn().mockResolvedValue(['acc1', 'acc2']) };
        const cache = { delByPrefix: jest.fn().mockResolvedValue(undefined) };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, cache, {});
        return { controller, usersService, cache };
    }
    it('a timezone change busts the real-salary answer of every account (the country is guessed from it)', async () => {
        const { controller, usersService, cache } = makeWithCache();
        await controller.updateProfile(req, { timezone: 'Europe/Berlin' });
        expect(usersService.listAccountIds).toHaveBeenCalledWith('u1');
        expect(cache.delByPrefix).toHaveBeenCalledWith('rs:acc1:');
        expect(cache.delByPrefix).toHaveBeenCalledWith('rs:acc2:');
    });
    it('a change that affects neither country nor timezone busts nothing', async () => {
        const { controller, cache } = makeWithCache();
        await controller.updateProfile(req, { name: 'B' });
        expect(cache.delByPrefix).not.toHaveBeenCalled();
    });
});
describe('UsersController.updateProfile payment handle', () => {
    it('rejects an invalid paymentMethod', async () => {
        const { controller } = makeController();
        await expect(controller.updateProfile(req, { paymentMethod: 'venmo' })).rejects.toBeInstanceOf(common_1.BadRequestException);
    });
    it('rejects a malformed paymentHandle (disallowed characters)', async () => {
        const { controller } = makeController();
        await expect(controller.updateProfile(req, { paymentHandle: '<script>alert(1)</script>' })).rejects.toBeInstanceOf(common_1.BadRequestException);
    });
    it('accepts a valid paymentMethod + paymentHandle (BLIK phone number with + and space) and returns them', async () => {
        const update = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            contributeCommunityPrices: false, themeMode: 'system', accentColor: null,
            paymentMethod: 'blik', paymentHandle: '+48 123 456 789',
        });
        const { controller } = makeController(update);
        const res = await controller.updateProfile(req, { paymentMethod: 'blik', paymentHandle: '+48 123 456 789' });
        expect(update).toHaveBeenCalledWith('u1', { paymentMethod: 'blik', paymentHandle: '+48 123 456 789' });
        expect(res.paymentMethod).toBe('blik');
        expect(res.paymentHandle).toBe('+48 123 456 789');
    });
    it('clears paymentMethod and paymentHandle via explicit null', async () => {
        const update = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            contributeCommunityPrices: false, themeMode: 'system', accentColor: null,
            paymentMethod: null, paymentHandle: null,
        });
        const { controller } = makeController(update);
        const res = await controller.updateProfile(req, { paymentMethod: null, paymentHandle: null });
        expect(update).toHaveBeenCalledWith('u1', { paymentMethod: null, paymentHandle: null });
        expect(res.paymentMethod).toBeNull();
        expect(res.paymentHandle).toBeNull();
    });
    it('leaves paymentMethod/paymentHandle untouched when absent from the body (distinct from explicit null)', async () => {
        const update = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            contributeCommunityPrices: false, themeMode: 'system', accentColor: null,
            paymentMethod: 'revolut', paymentHandle: '@existing-handle',
        });
        const { controller } = makeController(update);
        await controller.updateProfile(req, { name: 'New Name' });
        expect(update).toHaveBeenCalledWith('u1', { name: 'New Name' });
        const forwarded = update.mock.calls[0][1];
        expect(forwarded).not.toHaveProperty('paymentMethod');
        expect(forwarded).not.toHaveProperty('paymentHandle');
    });
});
describe('UsersController.updateProfile leaflet consent notice', () => {
    const saved = (over = {}) => ({
        id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
        contributeCommunityPrices: true, themeMode: 'system', accentColor: null,
        leafletConsentNoticeAt: new Date('2026-11-11T10:00:00Z'), notifyLeafletPromos: true, ...over,
    });
    it("leafletConsentNoticeAt: 'now' stamps the server time and returns it", async () => {
        const update = jest.fn().mockResolvedValue(saved());
        const { controller } = makeController(update);
        const before = Date.now();
        const res = await controller.updateProfile(req, { leafletConsentNoticeAt: 'now' });
        const data = update.mock.calls[0][1];
        expect(data.leafletConsentNoticeAt).toBeInstanceOf(Date);
        expect(data.leafletConsentNoticeAt.getTime()).toBeGreaterThanOrEqual(before);
        expect(res.leafletConsentNoticeAt).toEqual(new Date('2026-11-11T10:00:00Z'));
    });
    it('rejects any other leafletConsentNoticeAt value (the client never picks the time)', async () => {
        const { controller, update } = makeController();
        await expect(controller.updateProfile(req, { leafletConsentNoticeAt: '2020-01-01' })).rejects.toBeInstanceOf(common_1.BadRequestException);
        await expect(controller.updateProfile(req, { leafletConsentNoticeAt: null })).rejects.toBeInstanceOf(common_1.BadRequestException);
        expect(update).not.toHaveBeenCalled();
    });
    it('opting in to community prices also stamps leafletConsentNoticeAt (the new copy mentions leaflets)', async () => {
        const update = jest.fn().mockResolvedValue(saved());
        const { controller } = makeController(update);
        await controller.updateProfile(req, { contributeCommunityPrices: true });
        const data = update.mock.calls[0][1];
        expect(data.contributeCommunityPrices).toBe(true);
        expect(data.leafletConsentNoticeAt).toBeInstanceOf(Date);
    });
    it('opting out does not touch leafletConsentNoticeAt', async () => {
        const update = jest.fn().mockResolvedValue(saved({ contributeCommunityPrices: false }));
        const { controller } = makeController(update);
        await controller.updateProfile(req, { contributeCommunityPrices: false });
        expect(update).toHaveBeenCalledWith('u1', { contributeCommunityPrices: false });
    });
    it('getProfile returns leafletConsentNoticeAt (null when never seen)', async () => {
        const findById = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            aiResponseMode: 'balanced', aiModel: 'balanced', contributeCommunityPrices: true,
            themeMode: 'system', accentColor: null, createdAt: new Date('2026-01-01'),
            paymentMethod: null, paymentHandle: null, leafletConsentNoticeAt: null,
        });
        const usersService = { findById, getPaymentMethods: jest.fn().mockResolvedValue([]) };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.getProfile(req);
        expect(res.leafletConsentNoticeAt).toBeNull();
    });
});
describe('UsersController.getProfile payment handle', () => {
    it('returns the stored paymentMethod/paymentHandle', async () => {
        const findById = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            aiResponseMode: 'balanced', aiModel: 'balanced', contributeCommunityPrices: false,
            themeMode: 'system', accentColor: null, createdAt: new Date('2026-01-01'),
            paymentMethod: 'paypal', paymentHandle: 'user@paypal.com',
        });
        const getPaymentMethods = jest.fn().mockResolvedValue([]);
        const usersService = { findById, updateLastSync: jest.fn().mockResolvedValue(null), getPaymentMethods };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.getProfile(req);
        expect(res.paymentMethod).toBe('paypal');
        expect(res.paymentHandle).toBe('user@paypal.com');
    });
    it('returns null paymentMethod/paymentHandle when never set', async () => {
        const findById = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            aiResponseMode: 'balanced', aiModel: 'balanced', contributeCommunityPrices: false,
            themeMode: 'system', accentColor: null, createdAt: new Date('2026-01-01'),
            paymentMethod: null, paymentHandle: null,
        });
        const getPaymentMethods = jest.fn().mockResolvedValue([]);
        const usersService = { findById, updateLastSync: jest.fn().mockResolvedValue(null), getPaymentMethods };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.getProfile(req);
        expect(res.paymentMethod).toBeNull();
        expect(res.paymentHandle).toBeNull();
    });
    it('includes the ordered paymentMethods list from UsersService.getPaymentMethods', async () => {
        const findById = jest.fn().mockResolvedValue({
            id: 'u1', email: 'a@b.c', name: 'A', currencyCode: 'USD', timezone: 'UTC',
            aiResponseMode: 'balanced', aiModel: 'balanced', contributeCommunityPrices: false,
            themeMode: 'system', accentColor: null, createdAt: new Date('2026-01-01'),
            paymentMethod: null, paymentHandle: null,
        });
        const getPaymentMethods = jest.fn().mockResolvedValue([
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'blik', handle: '+48 123 456 789' },
        ]);
        const usersService = { findById, updateLastSync: jest.fn().mockResolvedValue(null), getPaymentMethods };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.getProfile(req);
        expect(getPaymentMethods).toHaveBeenCalledWith('u1');
        expect(res.paymentMethods).toEqual([
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'blik', handle: '+48 123 456 789' },
        ]);
    });
});
describe('UsersController.replacePaymentMethods', () => {
    it('delegates to UsersService.replacePaymentMethods with the caller id and returns the resulting list', async () => {
        const replacePaymentMethods = jest.fn().mockResolvedValue([
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'paypal', handle: 'pp-handle' },
        ]);
        const usersService = { replacePaymentMethods };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.replacePaymentMethods(req, {
            paymentMethods: [
                { method: 'revolut', handle: 'rev-handle' },
                { method: 'paypal', handle: 'pp-handle' },
            ],
        });
        expect(replacePaymentMethods).toHaveBeenCalledWith('u1', [
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'paypal', handle: 'pp-handle' },
        ]);
        expect(res).toEqual({
            paymentMethods: [
                { method: 'revolut', handle: 'rev-handle' },
                { method: 'paypal', handle: 'pp-handle' },
            ],
        });
    });
    it('accepts an empty list (clears every configured method)', async () => {
        const replacePaymentMethods = jest.fn().mockResolvedValue([]);
        const usersService = { replacePaymentMethods };
        const controller = new users_controller_1.UsersController(usersService, {}, {}, {}, {}, {}, {});
        const res = await controller.replacePaymentMethods(req, { paymentMethods: [] });
        expect(replacePaymentMethods).toHaveBeenCalledWith('u1', []);
        expect(res).toEqual({ paymentMethods: [] });
    });
});
describe('PUT /users/me/payment-methods — DTO validation (real ValidationPipe)', () => {
    let app;
    const usersService = {
        replacePaymentMethods: jest.fn().mockResolvedValue([{ method: 'revolut', handle: 'rev-handle' }]),
    };
    const passThroughGuard = {
        canActivate: (ctx) => {
            const httpReq = ctx.switchToHttp().getRequest();
            httpReq.user = { id: 'user-1' };
            return true;
        },
    };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [users_controller_1.UsersController],
            providers: [
                { provide: users_service_1.UsersService, useValue: usersService },
                { provide: telegram_link_service_1.TelegramLinkService, useValue: {} },
                { provide: telegram_bot_service_1.TelegramBotService, useValue: {} },
                { provide: whatsapp_link_service_1.WhatsAppLinkService, useValue: {} },
                { provide: slack_link_service_1.SlackLinkService, useValue: {} },
                { provide: cache_service_1.CacheService, useValue: {} },
                { provide: voice_digest_service_1.VoiceDigestService, useValue: {} },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(throttler_1.ThrottlerGuard)
            .useValue({ canActivate: () => true })
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue({ canActivate: () => true })
            .compile();
        app = moduleRef.createNestApplication();
        app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    beforeEach(() => jest.clearAllMocks());
    it('happy path: a valid list of distinct methods with valid handles returns 200', async () => {
        const res = await request(app.getHttpServer())
            .put('/users/me/payment-methods')
            .send({ paymentMethods: [{ method: 'revolut', handle: 'rev-handle' }, { method: 'blik', handle: '+48 123 456 789' }] });
        expect(res.status).toBe(200);
        expect(usersService.replacePaymentMethods).toHaveBeenCalledWith('user-1', [
            { method: 'revolut', handle: 'rev-handle' },
            { method: 'blik', handle: '+48 123 456 789' },
        ]);
    });
    it('rejects more than 5 entries', async () => {
        const paymentMethods = [
            { method: 'revolut', handle: 'h1' },
            { method: 'paypal', handle: 'h2' },
            { method: 'blik', handle: 'h3' },
            { method: 'cash', handle: 'h4' },
            { method: 'other', handle: 'h5' },
            { method: 'revolut', handle: 'h6' },
        ];
        const res = await request(app.getHttpServer()).put('/users/me/payment-methods').send({ paymentMethods });
        expect(res.status).toBe(400);
        expect(usersService.replacePaymentMethods).not.toHaveBeenCalled();
    });
    it('rejects a duplicate method', async () => {
        const res = await request(app.getHttpServer())
            .put('/users/me/payment-methods')
            .send({ paymentMethods: [{ method: 'revolut', handle: 'h1' }, { method: 'revolut', handle: 'h2' }] });
        expect(res.status).toBe(400);
        expect(usersService.replacePaymentMethods).not.toHaveBeenCalled();
    });
    it('rejects a malformed handle (disallowed characters)', async () => {
        const res = await request(app.getHttpServer())
            .put('/users/me/payment-methods')
            .send({ paymentMethods: [{ method: 'revolut', handle: '<script>alert(1)</script>' }] });
        expect(res.status).toBe(400);
        expect(usersService.replacePaymentMethods).not.toHaveBeenCalled();
    });
    it('rejects an unknown method value', async () => {
        const res = await request(app.getHttpServer())
            .put('/users/me/payment-methods')
            .send({ paymentMethods: [{ method: 'venmo', handle: 'h1' }] });
        expect(res.status).toBe(400);
        expect(usersService.replacePaymentMethods).not.toHaveBeenCalled();
    });
    it('accepts an empty array — clears the list', async () => {
        usersService.replacePaymentMethods.mockResolvedValueOnce([]);
        const res = await request(app.getHttpServer()).put('/users/me/payment-methods').send({ paymentMethods: [] });
        expect(res.status).toBe(200);
        expect(usersService.replacePaymentMethods).toHaveBeenCalledWith('user-1', []);
    });
});
describe('UsersController voice digest settings', () => {
    function makeWithVoiceDigest() {
        const getSettings = jest.fn();
        const updateSettings = jest.fn();
        const voiceDigestService = { getSettings, updateSettings };
        const controller = new users_controller_1.UsersController({}, {}, {}, {}, {}, {}, voiceDigestService);
        return { controller, getSettings, updateSettings };
    }
    it('GET me/voice-digest delegates to VoiceDigestService.getSettings and returns its result', async () => {
        const { controller, getSettings } = makeWithVoiceDigest();
        const settings = {
            enabled: true, day: 1, hour: 8, channel: 'telegram',
            availableChannels: ['telegram'], whatsappAvailable: false,
        };
        getSettings.mockResolvedValue(settings);
        const res = await controller.getVoiceDigestSettings(req);
        expect(getSettings).toHaveBeenCalledWith('u1');
        expect(res).toEqual(settings);
    });
    it('PATCH me/voice-digest delegates to VoiceDigestService.updateSettings with the caller id and body, and returns its result', async () => {
        const { controller, updateSettings } = makeWithVoiceDigest();
        const settings = {
            enabled: true, day: 3, hour: 20, channel: 'whatsapp',
            availableChannels: ['telegram', 'whatsapp'], whatsappAvailable: true,
        };
        updateSettings.mockResolvedValue(settings);
        const res = await controller.updateVoiceDigestSettings(req, { day: 3, hour: 20, channel: 'whatsapp' });
        expect(updateSettings).toHaveBeenCalledWith('u1', { day: 3, hour: 20, channel: 'whatsapp' });
        expect(res).toEqual(settings);
    });
});
describe('PATCH /users/me/voice-digest — DTO validation (real ValidationPipe)', () => {
    let app;
    const voiceDigestService = {
        updateSettings: jest.fn().mockResolvedValue({
            enabled: true, day: 1, hour: 8, channel: 'telegram',
            availableChannels: ['telegram'], whatsappAvailable: false,
        }),
    };
    const passThroughGuard = {
        canActivate: (ctx) => {
            const httpReq = ctx.switchToHttp().getRequest();
            httpReq.user = { id: 'user-1' };
            return true;
        },
    };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [users_controller_1.UsersController],
            providers: [
                { provide: users_service_1.UsersService, useValue: {} },
                { provide: telegram_link_service_1.TelegramLinkService, useValue: {} },
                { provide: telegram_bot_service_1.TelegramBotService, useValue: {} },
                { provide: whatsapp_link_service_1.WhatsAppLinkService, useValue: {} },
                { provide: slack_link_service_1.SlackLinkService, useValue: {} },
                { provide: cache_service_1.CacheService, useValue: {} },
                { provide: voice_digest_service_1.VoiceDigestService, useValue: voiceDigestService },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard)
            .useValue(passThroughGuard)
            .overrideGuard(throttler_1.ThrottlerGuard)
            .useValue({ canActivate: () => true })
            .overrideGuard(account_context_middleware_1.AccountContextGuard)
            .useValue({ canActivate: () => true })
            .compile();
        app = moduleRef.createNestApplication();
        app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    beforeEach(() => jest.clearAllMocks());
    it('happy path: a valid partial body returns 200', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ enabled: true, day: 1, hour: 8 });
        expect(res.status).toBe(200);
        expect(voiceDigestService.updateSettings).toHaveBeenCalledWith('user-1', { enabled: true, day: 1, hour: 8 });
    });
    it('rejects day out of range (7)', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ day: 7 });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('rejects a negative day', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ day: -1 });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('rejects hour out of range (24)', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ hour: 24 });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('rejects a non-integer hour', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ hour: 8.5 });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('rejects an unknown channel value', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ channel: 'sms' });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('rejects an unexpected extra field (whitelist)', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({ enabled: true, foo: 'bar' });
        expect(res.status).toBe(400);
        expect(voiceDigestService.updateSettings).not.toHaveBeenCalled();
    });
    it('accepts an empty body (no fields to change)', async () => {
        const res = await request(app.getHttpServer()).patch('/users/me/voice-digest').send({});
        expect(res.status).toBe(200);
        expect(voiceDigestService.updateSettings).toHaveBeenCalledWith('user-1', {});
    });
});
describe('UsersController.updateProfile field whitelist (ABA-807)', () => {
    it('drops every key that is not a profile field before it reaches prisma.user.update', async () => {
        const update = jest.fn().mockResolvedValue({ id: 'u1', email: 'a@b.c', name: 'B' });
        const { controller } = makeController(update);
        await controller.updateProfile(req, {
            name: 'B',
            isVerified: true,
            email: 'victim@example.com',
            isActive: true,
            defaultAccountId: 'victim-account',
            passwordHash: 'x',
            googleId: 'g',
        });
        expect(update).toHaveBeenCalledWith('u1', { name: 'B' });
    });
});
//# sourceMappingURL=users.controller.spec.js.map