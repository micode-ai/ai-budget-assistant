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
var VoiceHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceHandler = void 0;
const common_1 = require("@nestjs/common");
const whisper_service_1 = require("../../ai/services/whisper.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const chat_handler_1 = require("./chat.handler");
const i18n_1 = require("../helpers/i18n");
let VoiceHandler = VoiceHandler_1 = class VoiceHandler {
    constructor(whisperService, subscriptionsService, whatsAppClient, chatHandler) {
        this.whisperService = whisperService;
        this.subscriptionsService = subscriptionsService;
        this.whatsAppClient = whatsAppClient;
        this.chatHandler = chatHandler;
        this.logger = new common_1.Logger(VoiceHandler_1.name);
    }
    async handle(msg, userState) {
        const { userId, accountId, waPhoneNumber, language } = userState;
        try {
            const media = msg.voice ?? msg.audio;
            if (!media) {
                this.logger.warn(`VoiceHandler: no voice/audio in message ${msg.id}`);
                return;
            }
            try {
                await this.subscriptionsService.trackAiUsage(userId, 'voice', 2.0, accountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await this.whatsAppClient.sendText(waPhoneNumber, (0, i18n_1.t)('aiLimitReached', language));
                    return;
                }
                throw e;
            }
            const { buffer, mimeType } = await this.whatsAppClient.downloadMedia(media.id);
            const transcription = await this.whisperService.transcribe(buffer, undefined, mimeType);
            if (!transcription.text || transcription.text.trim().length === 0) {
                await this.whatsAppClient.sendText(waPhoneNumber, (0, i18n_1.t)('speechNotRecognized', language));
                return;
            }
            const transcript = transcription.text.trim();
            await this.whatsAppClient.sendText(waPhoneNumber, `🎤 _"${transcript}"_`);
            await this.chatHandler.handleText(transcript, userState);
        }
        catch (error) {
            this.logger.error(`VoiceHandler error for ${waPhoneNumber}: ${error}`);
            await this.whatsAppClient.sendText(waPhoneNumber, (0, i18n_1.t)('voiceFailed', language));
        }
    }
};
exports.VoiceHandler = VoiceHandler;
exports.VoiceHandler = VoiceHandler = VoiceHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [whisper_service_1.WhisperService,
        usage_tracking_service_1.UsageTrackingService,
        whatsapp_client_service_1.WhatsAppClientService,
        chat_handler_1.ChatHandler])
], VoiceHandler);
//# sourceMappingURL=voice.handler.js.map