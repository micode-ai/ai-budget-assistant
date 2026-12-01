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
const slack_client_service_1 = require("../slack-client.service");
const chat_handler_1 = require("./chat.handler");
const i18n_1 = require("../helpers/i18n");
let VoiceHandler = VoiceHandler_1 = class VoiceHandler {
    constructor(whisperService, subscriptionsService, slackClient, chatHandler) {
        this.whisperService = whisperService;
        this.subscriptionsService = subscriptionsService;
        this.slackClient = slackClient;
        this.chatHandler = chatHandler;
        this.logger = new common_1.Logger(VoiceHandler_1.name);
    }
    async handle(file, userState) {
        const { userId, accountId, channel, language } = userState;
        const teamId = userState.slackTeamId;
        let ts;
        try {
            try {
                await this.subscriptionsService.trackAiUsage(userId, 'voice', 2.0, accountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('aiLimitReached', language));
                    return;
                }
                throw e;
            }
            const url = file.url_private_download;
            if (!url) {
                this.logger.warn(`Voice file ${file.id} has no url_private_download`);
                await this.slackClient.sendText(teamId, channel, (0, i18n_1.t)('voiceFailed', language));
                return;
            }
            ts = await this.slackClient.postPlaceholder(teamId, channel, (0, i18n_1.t)('thinking', language));
            const { buffer, mimeType } = await this.slackClient.downloadFile(teamId, url, file.mimetype);
            const transcription = await this.whisperService.transcribe(buffer, undefined, mimeType);
            if (!transcription.text || transcription.text.trim().length === 0) {
                await this.slackClient.replyText(teamId, channel, ts, (0, i18n_1.t)('speechNotRecognized', language));
                return;
            }
            const transcript = transcription.text.trim();
            const echo = `🎤 _"${transcript}"_`;
            if (ts) {
                await this.slackClient.updateText(teamId, userState.channel, ts, echo);
            }
            else {
                await this.slackClient.sendText(teamId, userState.channel, echo);
            }
            await this.chatHandler.handleText(transcript, userState);
        }
        catch (error) {
            this.logger.error(`VoiceHandler error for ${channel}: ${error}`);
            await this.slackClient.replyText(teamId, channel, ts, (0, i18n_1.t)('voiceFailed', language));
        }
    }
};
exports.VoiceHandler = VoiceHandler;
exports.VoiceHandler = VoiceHandler = VoiceHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [whisper_service_1.WhisperService,
        usage_tracking_service_1.UsageTrackingService,
        slack_client_service_1.SlackClientService,
        chat_handler_1.ChatHandler])
], VoiceHandler);
//# sourceMappingURL=voice.handler.js.map