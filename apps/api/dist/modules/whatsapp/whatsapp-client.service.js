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
var WhatsAppClientService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppClientService = exports.WhatsAppGraphError = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const download_media_1 = require("./helpers/download-media");
class WhatsAppGraphError extends Error {
    constructor(message, status, code) {
        super(message);
        this.status = status;
        this.code = code;
        this.name = 'WhatsAppGraphError';
    }
}
exports.WhatsAppGraphError = WhatsAppGraphError;
let WhatsAppClientService = WhatsAppClientService_1 = class WhatsAppClientService {
    constructor(config) {
        this.logger = new common_1.Logger(WhatsAppClientService_1.name);
        const apiVersion = config.get('WHATSAPP_API_VERSION') || 'v21.0';
        this.accessToken = config.get('WHATSAPP_ACCESS_TOKEN') || '';
        this.phoneNumberId = config.get('WHATSAPP_PHONE_NUMBER_ID') || '';
        this.baseUrl = `https://graph.facebook.com/${apiVersion}/${this.phoneNumberId}`;
    }
    isConfigured() {
        return Boolean(this.accessToken && this.phoneNumberId);
    }
    async sendText(to, body) {
        if (!this.isConfigured()) {
            this.logger.warn('WhatsApp client not configured — skipping outbound message');
            return undefined;
        }
        return this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'text',
            text: { body, preview_url: false },
        });
    }
    async sendButtons(to, bodyText, buttons) {
        if (buttons.length === 0 || buttons.length > 3) {
            throw new Error(`WhatsApp interactive buttons require 1-3 entries (got ${buttons.length})`);
        }
        if (!this.isConfigured())
            return;
        await this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'interactive',
            interactive: {
                type: 'button',
                body: { text: bodyText },
                action: {
                    buttons: buttons.map((b) => ({
                        type: 'reply',
                        reply: { id: b.id, title: b.title.slice(0, 20) },
                    })),
                },
            },
        });
    }
    async sendList(to, bodyText, buttonLabel, rows) {
        if (rows.length === 0 || rows.length > 10) {
            throw new Error(`WhatsApp list-message rows must be 1-10 (got ${rows.length})`);
        }
        if (!this.isConfigured())
            return;
        await this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'interactive',
            interactive: {
                type: 'list',
                body: { text: bodyText },
                action: {
                    button: buttonLabel.slice(0, 20),
                    sections: [
                        {
                            rows: rows.map((r) => ({
                                id: r.id,
                                title: r.title.slice(0, 24),
                                description: r.description?.slice(0, 72),
                            })),
                        },
                    ],
                },
            },
        });
    }
    async downloadMedia(mediaId) {
        return (0, download_media_1.downloadMedia)(mediaId, this.accessToken);
    }
    async uploadMedia(buffer, mimeType, filename) {
        if (!this.isConfigured()) {
            throw new Error('WhatsApp client not configured — cannot upload media');
        }
        const form = new FormData();
        form.append('messaging_product', 'whatsapp');
        form.append('type', mimeType);
        form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), filename);
        const res = await fetch(`${this.baseUrl}/media`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${this.accessToken}` },
            body: form,
        });
        if (!res.ok) {
            throw await this.toGraphError(res, 'WhatsApp media upload failed');
        }
        const json = (await res.json());
        if (!json.id) {
            throw new Error('WhatsApp media upload returned no media id');
        }
        return json.id;
    }
    async sendAudio(to, mediaId) {
        if (!this.isConfigured())
            return undefined;
        return this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'audio',
            audio: { id: mediaId },
        });
    }
    async sendImage(to, mediaId, caption) {
        if (!this.isConfigured())
            return undefined;
        return this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'image',
            image: { id: mediaId, caption: caption.slice(0, 1024) },
        });
    }
    async sendTemplate(to, name, languageCode, quickReplyPayload) {
        if (!this.isConfigured())
            return undefined;
        return this.post({
            messaging_product: 'whatsapp',
            to: this.normalize(to),
            type: 'template',
            template: {
                name,
                language: { code: languageCode },
                components: [
                    {
                        type: 'button',
                        sub_type: 'quick_reply',
                        index: '0',
                        parameters: [{ type: 'payload', payload: quickReplyPayload }],
                    },
                ],
            },
        });
    }
    normalize(to) {
        return to.startsWith('+') ? to.slice(1) : to;
    }
    async post(body) {
        const res = await fetch(`${this.baseUrl}/messages`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });
        if (!res.ok) {
            throw await this.toGraphError(res, 'WhatsApp send failed');
        }
        try {
            const json = (await res.json());
            const id = json?.messages?.[0]?.id;
            return typeof id === 'string' ? id : undefined;
        }
        catch {
            return undefined;
        }
    }
    async toGraphError(res, label) {
        let code = null;
        try {
            const text = await res.text();
            const parsed = JSON.parse(text);
            code = typeof parsed?.error?.code === 'number' ? parsed.error.code : null;
        }
        catch {
        }
        this.logger.error(`${label}: status=${res.status} code=${code ?? 'unknown'}`);
        return new WhatsAppGraphError(`${label}: ${res.status}`, res.status, code);
    }
};
exports.WhatsAppClientService = WhatsAppClientService;
exports.WhatsAppClientService = WhatsAppClientService = WhatsAppClientService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], WhatsAppClientService);
//# sourceMappingURL=whatsapp-client.service.js.map