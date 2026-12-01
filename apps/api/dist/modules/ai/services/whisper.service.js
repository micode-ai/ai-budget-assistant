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
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhisperService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
let WhisperService = class WhisperService {
    constructor(configService) {
        this.configService = configService;
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async transcribe(audioBuffer, language, mimeType) {
        const detectedMime = mimeType || this.detectMimeType(audioBuffer);
        const ext = this.mimeToExt(detectedMime);
        const arrayBuffer = audioBuffer.buffer.slice(audioBuffer.byteOffset, audioBuffer.byteOffset + audioBuffer.byteLength);
        const blob = new Blob([arrayBuffer], { type: detectedMime });
        const file = new File([blob], `audio.${ext}`, { type: detectedMime });
        const response = await this.openai.audio.transcriptions.create({
            file,
            model: 'whisper-1',
            language: language || undefined,
            response_format: 'verbose_json',
        });
        return {
            text: response.text,
            language: response.language || language || 'en',
            duration: response.duration || 0,
        };
    }
    detectMimeType(buffer) {
        if (buffer.length < 12)
            return 'audio/m4a';
        if (buffer.slice(4, 8).toString() === 'ftyp')
            return 'audio/m4a';
        if (buffer.slice(0, 4).toString() === 'RIFF')
            return 'audio/wav';
        if (buffer.slice(0, 4).toString() === 'OggS')
            return 'audio/ogg';
        if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3)
            return 'audio/webm';
        if (buffer.slice(0, 3).toString() === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0))
            return 'audio/mpeg';
        if (buffer.slice(0, 4).toString() === 'fLaC')
            return 'audio/flac';
        return 'audio/m4a';
    }
    mimeToExt(mime) {
        const map = {
            'audio/m4a': 'm4a',
            'audio/mp4': 'm4a',
            'audio/wav': 'wav',
            'audio/ogg': 'ogg',
            'audio/webm': 'webm',
            'audio/mpeg': 'mp3',
            'audio/flac': 'flac',
        };
        return map[mime] || 'm4a';
    }
};
exports.WhisperService = WhisperService;
exports.WhisperService = WhisperService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], WhisperService);
//# sourceMappingURL=whisper.service.js.map