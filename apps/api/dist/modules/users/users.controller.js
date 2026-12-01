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
exports.UsersController = void 0;
exports.pickProfileFields = pickProfileFields;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const users_service_1 = require("./users.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const telegram_link_service_1 = require("../telegram/telegram-link.service");
const telegram_bot_service_1 = require("../telegram/telegram-bot.service");
const whatsapp_link_service_1 = require("../whatsapp/whatsapp-link.service");
const slack_link_service_1 = require("../slack/slack-link.service");
const cache_service_1 = require("../../common/cache/cache.service");
const real_salary_validation_1 = require("../insights/real-salary/real-salary.validation");
const voice_digest_service_1 = require("../voice-digest/voice-digest.service");
const dto_1 = require("./dto");
const dto_2 = require("../auth/dto");
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const THEME_MODES = ['light', 'dark', 'system'];
const PAYMENT_METHODS = ['blik', 'revolut', 'paypal', 'cash', 'other'];
const PAYMENT_HANDLE_REGEX = /^[A-Za-z0-9+ ._-]{1,50}$/;
const PROFILE_FIELDS = [
    'name', 'currencyCode', 'timezone', 'language', 'contributeCommunityPrices', 'themeMode',
    'accentColor', 'paymentMethod', 'paymentHandle', 'inflationCountry',
];
function pickProfileFields(body) {
    const out = {};
    for (const key of PROFILE_FIELDS) {
        if (body && Object.prototype.hasOwnProperty.call(body, key))
            out[key] = body[key];
    }
    return out;
}
let UsersController = class UsersController {
    constructor(usersService, telegramLinkService, telegramBotService, whatsAppLinkService, slackLinkService, cache, voiceDigestService) {
        this.usersService = usersService;
        this.telegramLinkService = telegramLinkService;
        this.telegramBotService = telegramBotService;
        this.whatsAppLinkService = whatsAppLinkService;
        this.slackLinkService = slackLinkService;
        this.cache = cache;
        this.voiceDigestService = voiceDigestService;
    }
    async getProfile(req) {
        const user = await this.usersService.findById(req.user.id);
        if (!user) {
            throw new common_1.NotFoundException('User not found');
        }
        const adminEmails = (process.env.ADMIN_EMAILS || '')
            .split(',')
            .map((e) => e.trim().toLowerCase())
            .filter(Boolean);
        const paymentMethods = await this.usersService.getPaymentMethods(user.id);
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            currencyCode: user.currencyCode,
            timezone: user.timezone,
            aiResponseMode: user.aiResponseMode,
            aiModel: user.aiModel,
            contributeCommunityPrices: user.contributeCommunityPrices,
            themeMode: user.themeMode,
            accentColor: user.accentColor,
            paymentMethod: user.paymentMethod,
            paymentHandle: user.paymentHandle,
            paymentMethods,
            inflationCountry: user.inflationCountry,
            leafletConsentNoticeAt: user.leafletConsentNoticeAt ?? null,
            createdAt: user.createdAt,
            isAdmin: adminEmails.includes(user.email.toLowerCase()),
        };
    }
    async replacePaymentMethods(req, body) {
        const paymentMethods = await this.usersService.replacePaymentMethods(req.user.id, body.paymentMethods.map((m) => ({ method: m.method, handle: m.handle })));
        return { paymentMethods };
    }
    async search(req, q) {
        return this.usersService.search(req.user.id, q ?? '');
    }
    async updateProfile(req, body) {
        if (body.themeMode !== undefined && !THEME_MODES.includes(body.themeMode)) {
            throw new common_1.BadRequestException('Invalid themeMode');
        }
        if (body.accentColor !== undefined && body.accentColor !== null && !HEX_COLOR.test(body.accentColor)) {
            throw new common_1.BadRequestException('Invalid accentColor');
        }
        if (body.paymentMethod !== undefined && body.paymentMethod !== null && !PAYMENT_METHODS.includes(body.paymentMethod)) {
            throw new common_1.BadRequestException('Invalid paymentMethod');
        }
        if (body.paymentHandle !== undefined && body.paymentHandle !== null && !PAYMENT_HANDLE_REGEX.test(body.paymentHandle)) {
            throw new common_1.BadRequestException('Invalid paymentHandle');
        }
        if (body.inflationCountry !== undefined) {
            body.inflationCountry = (0, real_salary_validation_1.validateInflationCountry)(body.inflationCountry);
        }
        const { leafletConsentNoticeAt } = body;
        const profile = pickProfileFields(body);
        if (leafletConsentNoticeAt !== undefined && leafletConsentNoticeAt !== 'now') {
            throw new common_1.BadRequestException("Invalid leafletConsentNoticeAt (only 'now' is accepted)");
        }
        const data = { ...profile };
        if (leafletConsentNoticeAt === 'now' || profile.contributeCommunityPrices === true) {
            data.leafletConsentNoticeAt = new Date();
        }
        const user = await this.usersService.update(req.user.id, data);
        if (body.inflationCountry !== undefined || body.timezone !== undefined) {
            for (const accountId of await this.usersService.listAccountIds(req.user.id)) {
                await this.cache.delByPrefix(`rs:${accountId}:`);
            }
        }
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            currencyCode: user.currencyCode,
            timezone: user.timezone,
            contributeCommunityPrices: user.contributeCommunityPrices,
            themeMode: user.themeMode,
            accentColor: user.accentColor,
            paymentMethod: user.paymentMethod,
            paymentHandle: user.paymentHandle,
            inflationCountry: user.inflationCountry,
            leafletConsentNoticeAt: user.leafletConsentNoticeAt,
        };
    }
    async updateAiResponseMode(req, body) {
        await this.usersService.updateAiResponseMode(req.user.id, body.mode);
        return { success: true, mode: body.mode };
    }
    async updateAiModel(req, body) {
        await this.usersService.updateAiModel(req.user.id, body.model);
        return { success: true, model: body.model };
    }
    async updatePushToken(req, body) {
        await this.usersService.updatePushToken(req.user.id, body.pushToken);
        return { success: true };
    }
    async updateAcquisition(req, body) {
        await this.usersService.updateAcquisition(req.user.id, body);
    }
    async getNotificationPreferences(req) {
        return this.usersService.getNotificationPreferences(req.user.id);
    }
    async updateNotificationPreferences(req, body) {
        return this.usersService.updateNotificationPreferences(req.user.id, body);
    }
    async getVoiceDigestSettings(req) {
        return this.voiceDigestService.getSettings(req.user.id);
    }
    async updateVoiceDigestSettings(req, body) {
        return this.voiceDigestService.updateSettings(req.user.id, body);
    }
    async deleteAccount(req) {
        await this.usersService.deactivate(req.user.id);
        return { success: true };
    }
    async generateTelegramLinkCode(req) {
        const result = await this.telegramLinkService.generateCode(req.user.id, req.accountId);
        return {
            code: result.code,
            expiresAt: result.expiresAt.toISOString(),
            botUsername: result.botUsername || this.telegramBotService.getBotUsername(),
        };
    }
    async getTelegramLinkStatus(req) {
        const link = await this.telegramLinkService.getLinkByUserId(req.user.id);
        if (!link) {
            return { linked: false };
        }
        return {
            linked: true,
            telegramUsername: link.telegramUsername,
            linkedAt: link.createdAt.toISOString(),
        };
    }
    async unlinkTelegram(req) {
        await this.telegramLinkService.unlinkByUserId(req.user.id);
        return { success: true };
    }
    async generateWhatsAppLinkCode(req) {
        const result = await this.whatsAppLinkService.generateCode(req.user.id, req.accountId);
        return {
            code: result.code,
            expiresAt: result.expiresAt.toISOString(),
            waPhoneNumber: result.waPhoneNumber,
        };
    }
    async getWhatsAppLinkStatus(req) {
        const link = await this.whatsAppLinkService.getLinkByUserId(req.user.id);
        if (!link) {
            return { linked: false };
        }
        return {
            linked: true,
            waPhoneNumber: link.waPhoneNumber,
            waProfileName: link.waProfileName,
            linkedAt: link.createdAt.toISOString(),
        };
    }
    async unlinkWhatsApp(req) {
        await this.whatsAppLinkService.unlinkByUserId(req.user.id);
        return { success: true };
    }
    async generateSlackLinkCode(req) {
        const result = await this.slackLinkService.generateCode(req.user.id, req.accountId);
        return { code: result.code, expiresAt: result.expiresAt.toISOString() };
    }
    async getSlackLinkStatus(req) {
        const link = await this.slackLinkService.getLinkByUserId(req.user.id);
        if (!link)
            return { linked: false };
        return {
            linked: true,
            slackProfileName: link.slackProfileName,
            linkedAt: link.createdAt.toISOString(),
        };
    }
    async unlinkSlack(req) {
        await this.slackLinkService.unlinkByUserId(req.user.id);
        return { success: true };
    }
};
exports.UsersController = UsersController;
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getProfile", null);
__decorate([
    (0, common_1.Put)('me/payment-methods'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.ReplaceUserPaymentMethodsDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "replacePaymentMethods", null);
__decorate([
    (0, common_1.Get)('search'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "search", null);
__decorate([
    (0, common_1.Patch)('me'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateProfile", null);
__decorate([
    (0, common_1.Patch)('me/ai-response-mode'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateAiResponseMode", null);
__decorate([
    (0, common_1.Patch)('me/ai-model'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateAiModel", null);
__decorate([
    (0, common_1.Patch)('me/push-token'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updatePushToken", null);
__decorate([
    (0, common_1.Patch)('me/acquisition'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_2.AcquisitionDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateAcquisition", null);
__decorate([
    (0, common_1.Get)('me/notification-preferences'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getNotificationPreferences", null);
__decorate([
    (0, common_1.Patch)('me/notification-preferences'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateNotificationPreferences", null);
__decorate([
    (0, common_1.Get)('me/voice-digest'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getVoiceDigestSettings", null);
__decorate([
    (0, common_1.Patch)('me/voice-digest'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.UpdateVoiceDigestDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "updateVoiceDigestSettings", null);
__decorate([
    (0, common_1.Delete)('me'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "deleteAccount", null);
__decorate([
    (0, common_1.Post)('me/telegram-link-code'),
    (0, common_1.UseGuards)(account_context_middleware_1.AccountContextGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "generateTelegramLinkCode", null);
__decorate([
    (0, common_1.Get)('me/telegram-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getTelegramLinkStatus", null);
__decorate([
    (0, common_1.Delete)('me/telegram-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "unlinkTelegram", null);
__decorate([
    (0, common_1.Post)('me/whatsapp-link-code'),
    (0, common_1.UseGuards)(account_context_middleware_1.AccountContextGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "generateWhatsAppLinkCode", null);
__decorate([
    (0, common_1.Get)('me/whatsapp-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getWhatsAppLinkStatus", null);
__decorate([
    (0, common_1.Delete)('me/whatsapp-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "unlinkWhatsApp", null);
__decorate([
    (0, common_1.Post)('me/slack-link-code'),
    (0, common_1.UseGuards)(account_context_middleware_1.AccountContextGuard),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "generateSlackLinkCode", null);
__decorate([
    (0, common_1.Get)('me/slack-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "getSlackLinkStatus", null);
__decorate([
    (0, common_1.Delete)('me/slack-link'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "unlinkSlack", null);
exports.UsersController = UsersController = __decorate([
    (0, common_1.Controller)('users'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        telegram_link_service_1.TelegramLinkService,
        telegram_bot_service_1.TelegramBotService,
        whatsapp_link_service_1.WhatsAppLinkService,
        slack_link_service_1.SlackLinkService,
        cache_service_1.CacheService,
        voice_digest_service_1.VoiceDigestService])
], UsersController);
//# sourceMappingURL=users.controller.js.map