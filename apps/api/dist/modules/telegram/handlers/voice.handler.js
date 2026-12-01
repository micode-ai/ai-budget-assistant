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
const chat_handler_1 = require("./chat.handler");
const download_file_1 = require("../helpers/download-file");
const i18n_1 = require("../helpers/i18n");
let VoiceHandler = VoiceHandler_1 = class VoiceHandler {
    constructor(whisperService, chatHandler, subscriptionsService) {
        this.whisperService = whisperService;
        this.chatHandler = chatHandler;
        this.subscriptionsService = subscriptionsService;
        this.logger = new common_1.Logger(VoiceHandler_1.name);
    }
    async handle(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            let fileId;
            if (ctx.message && 'voice' in ctx.message && ctx.message.voice) {
                fileId = ctx.message.voice.file_id;
            }
            else if (ctx.message && 'audio' in ctx.message && ctx.message.audio) {
                fileId = ctx.message.audio.file_id;
            }
            if (!fileId) {
                await ctx.reply('Could not process the audio. Please try again.');
                return;
            }
            try {
                await this.subscriptionsService.trackAiUsage(ctx.userState.userId, 'voice', 1.0, ctx.userState.accountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await ctx.reply((0, i18n_1.t)('aiLimitReached', ctx.userState?.language));
                    return;
                }
                throw e;
            }
            await ctx.sendChatAction('typing');
            const fileLink = await ctx.telegram.getFileLink(fileId);
            const buffer = await (0, download_file_1.downloadFile)(fileLink.href);
            const transcription = await this.whisperService.transcribe(buffer, ctx.userState.language !== 'en' ? ctx.userState.language : undefined);
            if (!transcription.text || transcription.text.trim().length === 0) {
                await ctx.reply((0, i18n_1.t)('speechNotRecognized', ctx.userState?.language));
                return;
            }
            await ctx.sendChatAction('typing');
            await ctx.reply(`🎤 <i>"${transcription.text}"</i>`, { parse_mode: 'HTML' });
            await this.chatHandler.processMessage(ctx, transcription.text);
        }
        catch (error) {
            this.logger.error(`Error processing voice message: ${error}`);
            await ctx.reply((0, i18n_1.t)('voiceFailed', ctx.userState?.language));
        }
    }
};
exports.VoiceHandler = VoiceHandler;
exports.VoiceHandler = VoiceHandler = VoiceHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [whisper_service_1.WhisperService,
        chat_handler_1.ChatHandler,
        usage_tracking_service_1.UsageTrackingService])
], VoiceHandler);
//# sourceMappingURL=voice.handler.js.map