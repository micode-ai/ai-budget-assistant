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
var VoiceDigestService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceDigestService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const notifications_service_1 = require("../notifications/notifications.service");
const digest_channel_registry_1 = require("./digest-channel.registry");
const voice_digest_facts_service_1 = require("./voice-digest-facts.service");
const voice_digest_narrator_service_1 = require("./voice-digest-narrator.service");
const tts_service_1 = require("./tts.service");
const digest_facts_util_1 = require("./digest-facts.util");
const voice_digest_blocked_i18n_1 = require("./voice-digest-blocked-i18n");
const USAGE_FEATURE_TYPE = 'voice_digest';
const USAGE_COST_UNITS = 0.5;
const ENCRYPTED_TIER_THRESHOLD = 2;
const TEXT_ENCRYPTED_TIER_THRESHOLD = 1;
function errorMessage(err) {
    return err instanceof Error ? err.message : String(err);
}
let VoiceDigestService = VoiceDigestService_1 = class VoiceDigestService {
    constructor(prisma, registry, factsService, narrator, tts, subscriptions, notifications, config) {
        this.prisma = prisma;
        this.registry = registry;
        this.factsService = factsService;
        this.narrator = narrator;
        this.tts = tts;
        this.subscriptions = subscriptions;
        this.notifications = notifications;
        this.config = config;
        this.logger = new common_1.Logger(VoiceDigestService_1.name);
    }
    async runForUser(userId, opts) {
        const now = opts?.now ?? new Date();
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { id: true, timezone: true, language: true, currencyCode: true, voiceDigestChannel: true },
            });
            if (!user)
                return 'no_channel';
            const channel = (opts?.channel ?? user.voiceDigestChannel);
            if (!channel)
                return 'no_channel';
            const sender = this.registry.get(channel);
            if (!sender)
                return 'no_channel';
            const linked = await sender.isLinked(userId);
            if (!linked)
                return 'no_channel';
            const linkAccountId = await sender.accountIdFor(userId);
            if (!linkAccountId)
                return 'no_channel';
            const account = await this.resolveAccountId(userId, linkAccountId);
            if (!account)
                return 'no_channel';
            const accountId = account.id;
            if (account.encryptionTier >= ENCRYPTED_TIER_THRESHOLD)
                return 'encrypted';
            const lang = user.language || 'en';
            const inputs = await this.factsService.gather(accountId, userId, user.currencyCode, now);
            const assembled = (0, digest_facts_util_1.assembleDigestFacts)(inputs);
            if (!assembled)
                return 'empty';
            const facts = account.encryptionTier >= TEXT_ENCRYPTED_TIER_THRESHOLD
                ? { ...assembled, topRise: null, shieldItem: null, restock: [] }
                : assembled;
            const { text } = await this.narrator.narrate(facts, lang);
            const audio = await this.tts.synthesize(text, lang);
            let result;
            try {
                result = await sender.send({ userId, lang, text, audio });
            }
            catch (err) {
                if (err instanceof digest_channel_registry_1.DigestBlockedError) {
                    await this.disableAndNotify(userId, channel);
                    return 'blocked';
                }
                if (err instanceof digest_channel_registry_1.DigestUnavailableError) {
                    return 'unavailable';
                }
                throw err;
            }
            if (!opts?.preview) {
                await this.prisma.user.update({ where: { id: userId }, data: { voiceDigestLastSentAt: now } });
            }
            await this.subscriptions.recordAdditionalUsage(userId, USAGE_FEATURE_TYPE, USAGE_COST_UNITS, accountId);
            return result;
        }
        catch (err) {
            this.logger.warn(`VoiceDigestService.runForUser failed for user ${userId}: ${errorMessage(err)}`);
            return 'failed';
        }
    }
    async handleBlocked(userId, channel) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { voiceDigestEnabled: true, voiceDigestChannel: true },
        });
        if (!user?.voiceDigestEnabled || user.voiceDigestChannel !== channel)
            return false;
        await this.disableAndNotify(userId, channel);
        return true;
    }
    async disableAndNotify(userId, channel) {
        await this.prisma.user.update({ where: { id: userId }, data: { voiceDigestEnabled: false } });
        this.notifications
            .sendToUser(userId, (l) => (0, voice_digest_blocked_i18n_1.blockedDigestPushTitle)(l), (l) => (0, voice_digest_blocked_i18n_1.blockedDigestPushBody)(l, channel), { type: 'voice_digest_disabled' }, 'voice_digest_disabled')
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'VoiceDigestService.blockedPush'));
    }
    async resolveAccountId(userId, linkAccountId) {
        const linked = await this.prisma.account.findFirst({
            where: { id: linkAccountId, isActive: true, members: { some: { userId } } },
            select: { id: true, encryptionTier: true },
        });
        if (linked)
            return linked;
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { defaultAccountId: true } });
        if (!user?.defaultAccountId || user.defaultAccountId === linkAccountId)
            return null;
        return this.prisma.account.findFirst({
            where: { id: user.defaultAccountId, isActive: true, members: { some: { userId } } },
            select: { id: true, encryptionTier: true },
        });
    }
    async getSettings(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { voiceDigestEnabled: true, voiceDigestDay: true, voiceDigestHour: true, voiceDigestChannel: true },
        });
        if (!user)
            throw new common_1.NotFoundException('User not found');
        const availableChannels = [];
        for (const channel of this.registry.channels()) {
            const sender = this.registry.get(channel);
            if (sender && (await sender.isLinked(userId)))
                availableChannels.push(channel);
        }
        const whatsappLinked = availableChannels.includes('whatsapp');
        const whatsappTemplateConfigured = this.isWhatsAppTemplateConfigured();
        const storedChannel = user.voiceDigestChannel;
        const channel = storedChannel && availableChannels.includes(storedChannel) ? storedChannel : null;
        return {
            enabled: user.voiceDigestEnabled,
            day: user.voiceDigestDay,
            hour: user.voiceDigestHour,
            channel,
            availableChannels,
            whatsappAvailable: whatsappLinked && whatsappTemplateConfigured,
        };
    }
    async updateSettings(userId, dto) {
        if (dto.day !== undefined && (!Number.isInteger(dto.day) || dto.day < 0 || dto.day > 6)) {
            throw new common_1.BadRequestException('day must be an integer between 0 and 6');
        }
        if (dto.hour !== undefined && (!Number.isInteger(dto.hour) || dto.hour < 0 || dto.hour > 23)) {
            throw new common_1.BadRequestException('hour must be an integer between 0 and 23');
        }
        const current = await this.getSettings(userId);
        if (dto.channel !== undefined && !current.availableChannels.includes(dto.channel)) {
            throw new common_1.BadRequestException('channel is not linked for this user');
        }
        if (dto.channel !== undefined && !this.isDeliverable(dto.channel)) {
            throw new common_1.BadRequestException('the WhatsApp voice digest is not available yet');
        }
        const data = {};
        if (dto.day !== undefined)
            data.voiceDigestDay = dto.day;
        if (dto.hour !== undefined)
            data.voiceDigestHour = dto.hour;
        if (dto.channel !== undefined)
            data.voiceDigestChannel = dto.channel;
        const willBeEnabled = dto.enabled ?? current.enabled;
        if (willBeEnabled) {
            const resolvedChannel = dto.channel ?? current.channel;
            if (resolvedChannel && !this.isDeliverable(resolvedChannel)) {
                throw new common_1.BadRequestException('the WhatsApp voice digest is not available yet');
            }
            if (!resolvedChannel) {
                const pick = current.availableChannels.find((c) => this.isDeliverable(c));
                if (!pick)
                    throw new common_1.BadRequestException('no linked channel available to enable the voice digest');
                data.voiceDigestChannel = pick;
            }
        }
        if (dto.enabled !== undefined)
            data.voiceDigestEnabled = dto.enabled;
        await this.prisma.user.update({ where: { id: userId }, data });
        return this.getSettings(userId);
    }
    async enableFrom(userId, channel) {
        if (!this.isDeliverable(channel))
            return false;
        await this.prisma.user.update({
            where: { id: userId },
            data: { voiceDigestEnabled: true, voiceDigestChannel: channel },
        });
        return true;
    }
    isWhatsAppTemplateConfigured() {
        return !!this.config.get('WHATSAPP_DIGEST_TEMPLATE');
    }
    isDeliverable(channel) {
        return channel !== 'whatsapp' || this.isWhatsAppTemplateConfigured();
    }
    async disable(userId) {
        await this.prisma.user.update({ where: { id: userId }, data: { voiceDigestEnabled: false } });
    }
};
exports.VoiceDigestService = VoiceDigestService;
exports.VoiceDigestService = VoiceDigestService = VoiceDigestService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        digest_channel_registry_1.DigestChannelRegistry,
        voice_digest_facts_service_1.VoiceDigestFactsService,
        voice_digest_narrator_service_1.VoiceDigestNarratorService,
        tts_service_1.TtsService,
        usage_tracking_service_1.UsageTrackingService,
        notifications_service_1.NotificationsService,
        config_1.ConfigService])
], VoiceDigestService);
//# sourceMappingURL=voice-digest.service.js.map