"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const auth_service_1 = require("../auth/auth.service");
jest.mock('@simplewebauthn/server', () => ({
    generateRegistrationOptions: jest.fn(),
    verifyRegistrationResponse: jest.fn(),
    generateAuthenticationOptions: jest.fn(),
    verifyAuthenticationResponse: jest.fn(),
}));
const server_1 = require("@simplewebauthn/server");
const restore_credentials_service_1 = require("./restore-credentials.service");
const FINGERPRINT = 'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89:' +
    'AB:CD:EF:01:23:45:67:89:AB:CD:EF:01:23:45:67:89';
describe('RestoreCredentialsService — registration', () => {
    let service;
    let prisma;
    let cache;
    let auth;
    beforeEach(async () => {
        process.env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS = FINGERPRINT;
        prisma = {
            restoreCredential: {
                create: jest.fn(),
                deleteMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
            },
        };
        cache = { get: jest.fn(), set: jest.fn(), del: jest.fn(), getAndDelete: jest.fn() };
        auth = { buildAuthResponse: jest.fn() };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                restore_credentials_service_1.RestoreCredentialsService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: cache_service_1.CacheService, useValue: cache },
                { provide: auth_service_1.AuthService, useValue: auth },
            ],
        }).compile();
        service = module.get(restore_credentials_service_1.RestoreCredentialsService);
        jest.clearAllMocks();
    });
    afterEach(() => {
        delete process.env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS;
    });
    it('caches the issued challenge under the user key', async () => {
        server_1.generateRegistrationOptions.mockResolvedValue({ challenge: 'chal-1' });
        await service.getRegistrationOptions('u1', 'a@b.c');
        expect(cache.set).toHaveBeenCalledWith('restorecred:reg:u1', 'chal-1', 300);
    });
    it('passes the locked-down registration options to the library', async () => {
        server_1.generateRegistrationOptions.mockResolvedValue({ challenge: 'chal-1' });
        await service.getRegistrationOptions('u1', 'a@b.c');
        expect(server_1.generateRegistrationOptions).toHaveBeenCalledWith(expect.objectContaining({
            rpID: 'ai-budget.pl',
            attestationType: 'none',
            authenticatorSelection: { residentKey: 'required', userVerification: 'discouraged' },
            supportedAlgorithmIDs: [-7, -257],
        }));
    });
    it('stores the credential when verification succeeds', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique.mockResolvedValue(null);
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: {
                credential: {
                    id: 'cred-1',
                    publicKey: new Uint8Array([1, 2, 3]),
                    counter: 0,
                    transports: ['internal'],
                },
            },
        });
        await service.verifyRegistration('u1', {});
        expect(prisma.restoreCredential.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                userId: 'u1',
                credentialId: 'cred-1',
                counter: 0,
            }),
        });
        expect(cache.getAndDelete).toHaveBeenCalledWith('restorecred:reg:u1');
        expect(cache.del).not.toHaveBeenCalled();
    });
    it('rejects when no challenge was issued', async () => {
        cache.getAndDelete.mockResolvedValue(null);
        await expect(service.verifyRegistration('u1', {})).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(prisma.restoreCredential.create).not.toHaveBeenCalled();
    });
    it('rejects and stores nothing when the library says unverified', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        server_1.verifyRegistrationResponse.mockResolvedValue({ verified: false });
        await expect(service.verifyRegistration('u1', {})).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(prisma.restoreCredential.create).not.toHaveBeenCalled();
    });
    it('wraps a thrown verification error as an UnauthorizedException, not a 500', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        server_1.verifyRegistrationResponse.mockRejectedValue(new Error('bad attestation object'));
        await expect(service.verifyRegistration('u1', {})).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(prisma.restoreCredential.create).not.toHaveBeenCalled();
    });
    it('passes both the rp id and every expected origin to the verifier', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique.mockResolvedValue(null);
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: { credential: { id: 'c', publicKey: new Uint8Array(), counter: 0 } },
        });
        await service.verifyRegistration('u1', {});
        expect(server_1.verifyRegistrationResponse).toHaveBeenCalledWith(expect.objectContaining({
            expectedChallenge: 'chal-1',
            expectedRPID: 'ai-budget.pl',
            expectedOrigin: expect.arrayContaining([expect.stringContaining('android:apk-key-hash:')]),
        }));
    });
    it('consumes the registration challenge atomically, before verification, so a failed attempt cannot retry against the same challenge', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        server_1.verifyRegistrationResponse.mockResolvedValue({ verified: false });
        await expect(service.verifyRegistration('u1', {})).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(cache.getAndDelete).toHaveBeenCalledWith('restorecred:reg:u1');
        expect(cache.get).not.toHaveBeenCalled();
        expect(cache.del).not.toHaveBeenCalled();
        const consumeOrder = cache.getAndDelete.mock.invocationCallOrder[0];
        const verifyOrder = server_1.verifyRegistrationResponse.mock.invocationCallOrder[0];
        expect(consumeOrder).toBeLessThan(verifyOrder);
    });
    it('updates the existing row instead of creating a duplicate when the same user re-registers the same credential id', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row-1',
            userId: 'u1',
            credentialId: 'cred-1',
            publicKey: Buffer.from([9]),
            counter: 3,
            transports: [],
        });
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: {
                credential: {
                    id: 'cred-1',
                    publicKey: new Uint8Array([1, 2, 3]),
                    counter: 5,
                    transports: ['internal'],
                },
            },
        });
        await service.verifyRegistration('u1', {});
        expect(prisma.restoreCredential.create).not.toHaveBeenCalled();
        expect(prisma.restoreCredential.update).toHaveBeenCalledWith({
            where: { id: 'row-1' },
            data: expect.objectContaining({ counter: 5 }),
        });
    });
    it('persists the counter HIGH-WATER MARK, not the presented value, when a re-registration reports a lower counter than what is stored', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row-1',
            userId: 'u1',
            credentialId: 'cred-1',
            publicKey: Buffer.from([9]),
            counter: 5,
            transports: [],
        });
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: {
                credential: {
                    id: 'cred-1',
                    publicKey: new Uint8Array([1, 2, 3]),
                    counter: 0,
                    transports: ['internal'],
                },
            },
        });
        await service.verifyRegistration('u1', {});
        expect(prisma.restoreCredential.update).toHaveBeenCalledWith({
            where: { id: 'row-1' },
            data: expect.objectContaining({ counter: 5 }),
        });
    });
    it('rejects re-registering a credential id that already belongs to a DIFFERENT user, and never reassigns it', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row-1',
            userId: 'someone-else',
            credentialId: 'cred-1',
            publicKey: Buffer.from([9]),
            counter: 3,
            transports: [],
        });
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: {
                credential: { id: 'cred-1', publicKey: new Uint8Array([1]), counter: 0, transports: [] },
            },
        });
        await expect(service.verifyRegistration('u1', {})).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(prisma.restoreCredential.update).not.toHaveBeenCalled();
        expect(prisma.restoreCredential.create).not.toHaveBeenCalled();
    });
    it('re-resolves via findUnique and updates when a concurrent registration wins the create race (P2002)', async () => {
        cache.getAndDelete.mockResolvedValue('chal-1');
        prisma.restoreCredential.findUnique
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
            id: 'row-1',
            userId: 'u1',
            credentialId: 'cred-1',
            publicKey: Buffer.from([9]),
            counter: 0,
            transports: [],
        });
        prisma.restoreCredential.create.mockRejectedValue(Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }));
        server_1.verifyRegistrationResponse.mockResolvedValue({
            verified: true,
            registrationInfo: {
                credential: { id: 'cred-1', publicKey: new Uint8Array([1]), counter: 2, transports: [] },
            },
        });
        await service.verifyRegistration('u1', {});
        expect(prisma.restoreCredential.update).toHaveBeenCalledWith({
            where: { id: 'row-1' },
            data: expect.objectContaining({ counter: 2 }),
        });
    });
});
describe('RestoreCredentialsService — fails closed when unconfigured', () => {
    let service;
    let prisma;
    let cache;
    let auth;
    beforeEach(async () => {
        delete process.env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS;
        prisma = { restoreCredential: { create: jest.fn(), deleteMany: jest.fn().mockResolvedValue({ count: 0 }) } };
        cache = { get: jest.fn(), set: jest.fn(), del: jest.fn() };
        auth = { buildAuthResponse: jest.fn() };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                restore_credentials_service_1.RestoreCredentialsService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: cache_service_1.CacheService, useValue: cache },
                { provide: auth_service_1.AuthService, useValue: auth },
            ],
        }).compile();
        service = module.get(restore_credentials_service_1.RestoreCredentialsService);
        jest.clearAllMocks();
    });
    it('does not throw during construction when the env var is missing', () => {
        expect(service).toBeDefined();
    });
    it('rejects getRegistrationOptions with ServiceUnavailableException', async () => {
        await expect(service.getRegistrationOptions('u1', 'a@b.c')).rejects.toBeInstanceOf(common_1.ServiceUnavailableException);
        expect(server_1.generateRegistrationOptions).not.toHaveBeenCalled();
        expect(cache.set).not.toHaveBeenCalled();
    });
    it('still allows deleteForUser — sign-out cleanup must not depend on config', async () => {
        await service.deleteForUser('u1');
        expect(prisma.restoreCredential.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });
});
describe('RestoreCredentialsService — authentication', () => {
    let service;
    let prisma;
    let cache;
    let auth;
    const assertion = (challenge) => ({
        id: 'cred-1',
        response: {
            clientDataJSON: Buffer.from(JSON.stringify({ challenge })).toString('base64url'),
        },
    });
    beforeEach(async () => {
        process.env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS = FINGERPRINT;
        prisma = {
            restoreCredential: {
                create: jest.fn(),
                deleteMany: jest.fn(),
                findUnique: jest.fn(),
                update: jest.fn(),
            },
            user: { findUnique: jest.fn() },
        };
        cache = { get: jest.fn(), set: jest.fn(), del: jest.fn(), getAndDelete: jest.fn() };
        auth = { buildAuthResponse: jest.fn() };
        const module = await testing_1.Test.createTestingModule({
            providers: [
                restore_credentials_service_1.RestoreCredentialsService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: cache_service_1.CacheService, useValue: cache },
                { provide: auth_service_1.AuthService, useValue: auth },
            ],
        }).compile();
        service = module.get(restore_credentials_service_1.RestoreCredentialsService);
        jest.clearAllMocks();
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row1',
            userId: 'u1',
            credentialId: 'cred-1',
            publicKey: Buffer.from([42, 42, 42, 42, 42]),
            counter: 0,
            transports: [],
        });
        prisma.user.findUnique.mockResolvedValue({
            id: 'u1',
            email: 'a@b.c',
            isActive: true,
            isVerified: true,
        });
        server_1.verifyAuthenticationResponse.mockResolvedValue({
            verified: true,
            authenticationInfo: { newCounter: 0 },
        });
    });
    afterEach(() => {
        delete process.env.RESTORE_CREDENTIAL_CERT_FINGERPRINTS;
    });
    it('caches the issued challenge keyed by the challenge itself', async () => {
        server_1.generateAuthenticationOptions.mockResolvedValue({ challenge: 'chal-9' });
        await service.getAuthenticationOptions();
        expect(cache.set).toHaveBeenCalledWith('restorecred:auth:chal-9', '1', 300);
    });
    it('passes the locked-down authentication options to the library', async () => {
        server_1.generateAuthenticationOptions.mockResolvedValue({ challenge: 'chal-9' });
        await service.getAuthenticationOptions();
        expect(server_1.generateAuthenticationOptions).toHaveBeenCalledWith(expect.objectContaining({
            rpID: 'ai-budget.pl',
            allowCredentials: [],
            userVerification: 'discouraged',
        }));
    });
    it('pins that verifyAuthenticationResponse is called with the STORED credential row\'s public key and counter, plus the expected challenge/RP/origin', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        auth.buildAuthResponse.mockResolvedValue({});
        await service.verifyAuthentication(assertion('chal-9'));
        expect(server_1.verifyAuthenticationResponse).toHaveBeenCalledWith(expect.objectContaining({
            expectedChallenge: 'chal-9',
            expectedRPID: 'ai-budget.pl',
            expectedOrigin: expect.arrayContaining([expect.stringContaining('android:apk-key-hash:')]),
            credential: expect.objectContaining({
                id: 'cred-1',
                publicKey: new Uint8Array([42, 42, 42, 42, 42]),
                counter: 0,
            }),
        }));
    });
    it('returns a full session for the credential owner', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        auth.buildAuthResponse.mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
        const res = await service.verifyAuthentication(assertion('chal-9'));
        expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'u1' } });
        expect(auth.buildAuthResponse).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1' }));
        expect(res.accessToken).toBe('a');
    });
    it('consumes the challenge atomically, before verification, so a replay cannot race a slow signature check', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        auth.buildAuthResponse.mockResolvedValue({});
        await service.verifyAuthentication(assertion('chal-9'));
        expect(cache.getAndDelete).toHaveBeenCalledWith('restorecred:auth:chal-9');
        expect(cache.get).not.toHaveBeenCalled();
        expect(cache.del).not.toHaveBeenCalled();
        const consumeOrder = cache.getAndDelete.mock.invocationCallOrder[0];
        const verifyOrder = server_1.verifyAuthenticationResponse.mock.invocationCallOrder[0];
        expect(consumeOrder).toBeLessThan(verifyOrder);
    });
    it('rejects an assertion whose challenge was never issued', async () => {
        cache.getAndDelete.mockResolvedValue(null);
        await expect(service.verifyAuthentication(assertion('forged'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
    });
    it('wraps a thrown signature-verification error as an UnauthorizedException, not a 500', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        server_1.verifyAuthenticationResponse.mockRejectedValue(new Error('corrupted authenticatorData'));
        await expect(service.verifyAuthentication(assertion('chal-9'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(auth.buildAuthResponse).not.toHaveBeenCalled();
    });
    it('accepts a sign count of zero', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        auth.buildAuthResponse.mockResolvedValue({});
        await expect(service.verifyAuthentication(assertion('chal-9'))).resolves.toBeDefined();
    });
    it('rejects a counter that goes backwards from a non-zero value', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row1', userId: 'u1', credentialId: 'cred-1',
            publicKey: Buffer.from([1]), counter: 5, transports: [],
        });
        server_1.verifyAuthenticationResponse.mockResolvedValue({
            verified: true,
            authenticationInfo: { newCounter: 4 },
        });
        await expect(service.verifyAuthentication(assertion('chal-9'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
    });
    it('accepts a zero count from a credential that previously reported a non-zero one, but persists the counter HIGH-WATER MARK (5), not the presented 0', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row1', userId: 'u1', credentialId: 'cred-1',
            publicKey: Buffer.from([1]), counter: 5, transports: [],
        });
        server_1.verifyAuthenticationResponse.mockResolvedValue({
            verified: true,
            authenticationInfo: { newCounter: 0 },
        });
        auth.buildAuthResponse.mockResolvedValue({});
        await expect(service.verifyAuthentication(assertion('chal-9'))).resolves.toBeDefined();
        expect(prisma.restoreCredential.update).toHaveBeenCalledWith({
            where: { id: 'row1' },
            data: expect.objectContaining({ counter: 5 }),
        });
    });
    it('persists the presented counter when it genuinely advances past the stored high-water mark', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.restoreCredential.findUnique.mockResolvedValue({
            id: 'row1', userId: 'u1', credentialId: 'cred-1',
            publicKey: Buffer.from([1]), counter: 5, transports: [],
        });
        server_1.verifyAuthenticationResponse.mockResolvedValue({
            verified: true,
            authenticationInfo: { newCounter: 9 },
        });
        auth.buildAuthResponse.mockResolvedValue({});
        await expect(service.verifyAuthentication(assertion('chal-9'))).resolves.toBeDefined();
        expect(prisma.restoreCredential.update).toHaveBeenCalledWith({
            where: { id: 'row1' },
            data: expect.objectContaining({ counter: 9 }),
        });
    });
    it('rejects an unknown credential without a 500', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.restoreCredential.findUnique.mockResolvedValue(null);
        await expect(service.verifyAuthentication(assertion('chal-9'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
    });
    it('refuses a deactivated account', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.user.findUnique.mockResolvedValue({
            id: 'u1', email: 'a@b.c', isActive: false, isVerified: true,
        });
        await expect(service.verifyAuthentication(assertion('chal-9'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(auth.buildAuthResponse).not.toHaveBeenCalled();
    });
    it('refuses an unverified account', async () => {
        cache.getAndDelete.mockResolvedValue('1');
        prisma.user.findUnique.mockResolvedValue({
            id: 'u1', email: 'a@b.c', isActive: true, isVerified: false,
        });
        await expect(service.verifyAuthentication(assertion('chal-9'))).rejects.toBeInstanceOf(common_1.UnauthorizedException);
        expect(auth.buildAuthResponse).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=restore-credentials.service.spec.js.map