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
exports.WhatsAppDigestSender = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = require("ioredis");
const digest_channel_registry_1 = require("../../voice-digest/digest-channel.registry");
const digest_text_util_1 = require("../../voice-digest/digest-text.util");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const whatsapp_link_service_1 = require("../whatsapp-link.service");
const types_1 = require("../types");
const GRAPH_CODE_RECIPIENT_BLOCKED = 131026;
const GRAPH_CODE_OUTSIDE_WINDOW = 131047;
const CUSTOMER_SERVICE_WINDOW_MS = 23 * 60 * 60 * 1000;
const PENDING_DIGEST_TTL_SEC = 172800;
const DIGEST_MESSAGE_TTL_SEC = 259200;
function pendingKey(userId) {
    return `wa:vd:${userId}`;
}
function messageKey(wamid) {
    return `wa:vdmsg:${wamid}`;
}
let WhatsAppDigestSender = class WhatsAppDigestSender {
    constructor(registry, client, linkService, config, redis) {
        this.registry = registry;
        this.client = client;
        this.linkService = linkService;
        this.config = config;
        this.redis = redis;
        this.channel = 'whatsapp';
    }
    onModuleInit() {
        this.registry.register(this);
    }
    async isLinked(userId) {
        const link = await this.linkService.getLinkByUserId(userId);
        return link !== null;
    }
    async accountIdFor(userId) {
        const link = await this.linkService.getLinkByUserId(userId);
        return link?.defaultAccountId ?? null;
    }
    async send(payload) {
        if (!this.client.isConfigured()) {
            throw new digest_channel_registry_1.DigestUnavailableError('WhatsApp client not configured');
        }
        const link = await this.linkService.getLinkByUserId(payload.userId);
        if (!link) {
            throw new digest_channel_registry_1.DigestUnavailableError('No active WhatsApp link for user');
        }
        const withinWindow = link.lastInboundAt !== null && Date.now() - link.lastInboundAt.getTime() <= CUSTOMER_SERVICE_WINDOW_MS;
        if (withinWindow) {
            try {
                await this.deliverDirect(payload.userId, link.waPhoneNumber, payload.text, payload.audio);
                return 'sent';
            }
            catch (err) {
                const code = err instanceof whatsapp_client_service_1.WhatsAppGraphError ? err.code : null;
                if (code === GRAPH_CODE_RECIPIENT_BLOCKED) {
                    throw new digest_channel_registry_1.DigestBlockedError('WhatsApp recipient blocked the bot');
                }
                if (code !== GRAPH_CODE_OUTSIDE_WINDOW) {
                    throw err;
                }
            }
        }
        return this.sendViaTemplate(link.waPhoneNumber, payload);
    }
    async takeDigestRecipient(wamid) {
        return this.redis.getdel(messageKey(wamid));
    }
    async deliverPending(userId) {
        if (!this.client.isConfigured()) {
            throw new digest_channel_registry_1.DigestUnavailableError('WhatsApp client not configured');
        }
        const key = pendingKey(userId);
        const raw = await this.redis.getdel(key);
        if (!raw)
            return false;
        const link = await this.linkService.getLinkByUserId(userId);
        if (!link)
            return false;
        const pending = JSON.parse(raw);
        const audio = pending.audioB64 ? Buffer.from(pending.audioB64, 'base64') : null;
        try {
            await this.deliverDirect(userId, link.waPhoneNumber, pending.text, audio);
        }
        catch (err) {
            await this.redis.set(key, raw, 'EX', PENDING_DIGEST_TTL_SEC);
            throw err;
        }
        return true;
    }
    async deliverDirect(userId, to, text, audio) {
        if (audio) {
            const mediaId = await this.client.uploadMedia(audio, 'audio/ogg', 'digest.ogg');
            await this.rememberMessage(await this.client.sendAudio(to, mediaId), userId);
        }
        await this.rememberMessage(await this.client.sendText(to, text), userId);
    }
    async rememberMessage(wamid, userId) {
        if (!wamid)
            return;
        await this.redis.set(messageKey(wamid), userId, 'EX', DIGEST_MESSAGE_TTL_SEC);
    }
    async sendViaTemplate(to, payload) {
        const templateName = this.config.get('WHATSAPP_DIGEST_TEMPLATE');
        if (!templateName) {
            throw new digest_channel_registry_1.DigestUnavailableError('WHATSAPP_DIGEST_TEMPLATE is not configured');
        }
        const pending = {
            text: payload.text,
            audioB64: payload.audio ? payload.audio.toString('base64') : null,
        };
        await this.redis.set(pendingKey(payload.userId), JSON.stringify(pending), 'EX', PENDING_DIGEST_TTL_SEC);
        try {
            const wamid = await this.client.sendTemplate(to, templateName, (0, digest_text_util_1.templateLanguage)(payload.lang), 'vd--listen');
            await this.rememberMessage(wamid, payload.userId);
        }
        catch (err) {
            const code = err instanceof whatsapp_client_service_1.WhatsAppGraphError ? err.code : null;
            if (code === GRAPH_CODE_RECIPIENT_BLOCKED) {
                throw new digest_channel_registry_1.DigestBlockedError('WhatsApp recipient blocked the bot');
            }
            throw err;
        }
        return 'template';
    }
};
exports.WhatsAppDigestSender = WhatsAppDigestSender;
exports.WhatsAppDigestSender = WhatsAppDigestSender = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(types_1.WA_REDIS)),
    __metadata("design:paramtypes", [digest_channel_registry_1.DigestChannelRegistry,
        whatsapp_client_service_1.WhatsAppClientService,
        whatsapp_link_service_1.WhatsAppLinkService,
        config_1.ConfigService,
        ioredis_1.default])
], WhatsAppDigestSender);
//# sourceMappingURL=whatsapp-digest.sender.js.map