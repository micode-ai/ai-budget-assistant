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
var RestoreCredentialsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RestoreCredentialsService = void 0;
const common_1 = require("@nestjs/common");
const server_1 = require("@simplewebauthn/server");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const auth_service_1 = require("../auth/auth.service");
const restore_credential_config_1 = require("./restore-credential.config");
const CHALLENGE_TTL_SEC = 300;
const regKey = (userId) => `restorecred:reg:${userId}`;
const authKey = (challenge) => `restorecred:auth:${challenge}`;
let RestoreCredentialsService = RestoreCredentialsService_1 = class RestoreCredentialsService {
    constructor(prisma, cache, auth) {
        this.prisma = prisma;
        this.cache = cache;
        this.auth = auth;
        this.logger = new common_1.Logger(RestoreCredentialsService_1.name);
        try {
            this.config = (0, restore_credential_config_1.resolveRestoreCredentialConfig)(process.env);
        }
        catch (err) {
            this.logger.warn(`Restore credentials disabled: ${err.message}`);
            this.config = null;
        }
    }
    requireConfig() {
        if (!this.config) {
            throw new common_1.ServiceUnavailableException('Restore credentials are not configured');
        }
        return this.config;
    }
    async getRegistrationOptions(userId, email) {
        const config = this.requireConfig();
        const options = await (0, server_1.generateRegistrationOptions)({
            rpName: config.rpName,
            rpID: config.rpId,
            userID: Buffer.from(userId, 'utf8'),
            userName: email,
            attestationType: 'none',
            authenticatorSelection: { residentKey: 'required', userVerification: 'discouraged' },
            supportedAlgorithmIDs: [-7, -257],
        });
        await this.cache.set(regKey(userId), options.challenge, CHALLENGE_TTL_SEC);
        return options;
    }
    async verifyRegistration(userId, response) {
        const config = this.requireConfig();
        const expectedChallenge = await this.cache.getAndDelete(regKey(userId));
        if (!expectedChallenge) {
            throw new common_1.UnauthorizedException('No pending restore-credential registration');
        }
        let result;
        try {
            result = await (0, server_1.verifyRegistrationResponse)({
                response,
                expectedChallenge,
                expectedOrigin: config.expectedOrigins,
                expectedRPID: config.rpId,
                requireUserVerification: false,
            });
        }
        catch (err) {
            this.logger.warn(`Restore credential registration verification threw: ${err.message}`);
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        if (!result.verified || !result.registrationInfo) {
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        const { credential } = result.registrationInfo;
        await this.upsertCredential(userId, {
            credentialId: credential.id,
            publicKey: Buffer.from(credential.publicKey),
            counter: credential.counter,
            transports: credential.transports ?? [],
        });
        return { ok: true };
    }
    async upsertCredential(userId, data) {
        const existing = await this.prisma.restoreCredential.findUnique({
            where: { credentialId: data.credentialId },
        });
        if (existing) {
            await this.reconcileExistingCredential(userId, existing, data);
            return;
        }
        try {
            await this.prisma.restoreCredential.create({
                data: { userId, ...data },
            });
        }
        catch (err) {
            if (err?.code === 'P2002') {
                const race = await this.prisma.restoreCredential.findUnique({
                    where: { credentialId: data.credentialId },
                });
                if (race) {
                    await this.reconcileExistingCredential(userId, race, data);
                    return;
                }
            }
            throw err;
        }
    }
    async reconcileExistingCredential(userId, existing, data) {
        if (existing.userId !== userId) {
            this.logger.warn(`Restore credential ${existing.id} re-registration rejected: already ` +
                `registered to a different account (existing user ${existing.userId}, ` +
                `requesting user ${userId})`);
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        await this.prisma.restoreCredential.update({
            where: { id: existing.id },
            data: {
                publicKey: data.publicKey,
                counter: Math.max(existing.counter, data.counter),
                transports: data.transports,
            },
        });
    }
    async getAuthenticationOptions() {
        const config = this.requireConfig();
        const options = await (0, server_1.generateAuthenticationOptions)({
            rpID: config.rpId,
            allowCredentials: [],
            userVerification: 'discouraged',
        });
        await this.cache.set(authKey(options.challenge), '1', CHALLENGE_TTL_SEC);
        return options;
    }
    async verifyAuthentication(response) {
        const config = this.requireConfig();
        const challenge = this.readChallenge(response);
        const issued = await this.cache.getAndDelete(authKey(challenge));
        if (!issued) {
            throw new common_1.UnauthorizedException('Unknown or expired restore challenge');
        }
        const stored = await this.prisma.restoreCredential.findUnique({
            where: { credentialId: response.id },
        });
        if (!stored) {
            throw new common_1.UnauthorizedException('Unknown restore credential');
        }
        let result;
        try {
            result = await (0, server_1.verifyAuthenticationResponse)({
                response,
                expectedChallenge: challenge,
                expectedOrigin: config.expectedOrigins,
                expectedRPID: config.rpId,
                requireUserVerification: false,
                credential: {
                    id: stored.credentialId,
                    publicKey: new Uint8Array(stored.publicKey),
                    counter: stored.counter,
                    transports: stored.transports,
                },
            });
        }
        catch (err) {
            this.logger.warn(`Restore credential authentication verification threw: ${err.message}`);
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        if (!result.verified) {
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        const newCounter = result.authenticationInfo.newCounter;
        if (stored.counter > 0 && newCounter > 0 && newCounter <= stored.counter) {
            this.logger.warn(`Restore credential ${stored.id} replayed a counter (${newCounter} <= ${stored.counter})`);
            throw new common_1.UnauthorizedException('Restore credential failed verification');
        }
        const user = await this.prisma.user.findUnique({ where: { id: stored.userId } });
        if (!user) {
            throw new common_1.UnauthorizedException('Unknown restore credential');
        }
        if (!user.isActive) {
            throw new common_1.UnauthorizedException('Account is deactivated');
        }
        if (!user.isVerified) {
            throw new common_1.UnauthorizedException('Account is not verified');
        }
        await this.prisma.restoreCredential.update({
            where: { id: stored.id },
            data: { counter: Math.max(stored.counter, newCounter), lastUsedAt: new Date() },
        });
        return this.auth.buildAuthResponse(user);
    }
    readChallenge(response) {
        try {
            const json = Buffer.from(response.response.clientDataJSON, 'base64url').toString('utf8');
            const challenge = JSON.parse(json).challenge;
            if (typeof challenge !== 'string' || !challenge)
                throw new Error('missing challenge');
            return challenge;
        }
        catch {
            throw new common_1.UnauthorizedException('Malformed restore assertion');
        }
    }
    async deleteForUser(userId) {
        await this.prisma.restoreCredential.deleteMany({ where: { userId } });
    }
};
exports.RestoreCredentialsService = RestoreCredentialsService;
exports.RestoreCredentialsService = RestoreCredentialsService = RestoreCredentialsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        auth_service_1.AuthService])
], RestoreCredentialsService);
//# sourceMappingURL=restore-credentials.service.js.map