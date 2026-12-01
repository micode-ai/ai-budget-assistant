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
var TtsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TtsService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const MAX_INPUT_CHARS = 1500;
let TtsService = TtsService_1 = class TtsService {
    constructor(config, openai) {
        this.logger = new common_1.Logger(TtsService_1.name);
        const key = config.get('OPENAI_API_KEY');
        this.openai = openai ?? (key ? new openai_1.default({ apiKey: key, timeout: 30_000, maxRetries: 0 }) : null);
    }
    async synthesize(text, _lang) {
        if (!this.openai) {
            return null;
        }
        try {
            const input = text.length > MAX_INPUT_CHARS ? text.slice(0, MAX_INPUT_CHARS) : text;
            const res = await this.openai.audio.speech.create({
                model: 'gpt-4o-mini-tts',
                voice: 'alloy',
                input,
                response_format: 'opus',
            });
            return Buffer.from(await res.arrayBuffer());
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            this.logger.warn(`Voice digest TTS synthesis failed: ${message}`);
            return null;
        }
    }
};
exports.TtsService = TtsService;
exports.TtsService = TtsService = TtsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [config_1.ConfigService, Object])
], TtsService);
//# sourceMappingURL=tts.service.js.map