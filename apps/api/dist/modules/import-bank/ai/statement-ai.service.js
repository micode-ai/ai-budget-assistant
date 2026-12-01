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
var StatementAiService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatementAiService = exports.EXTRACTION_TIMEOUT_MS = exports.INFERENCE_TIMEOUT_MS = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const statement_ai_prompt_1 = require("./statement-ai.prompt");
const log_cache_usage_1 = require("../../ai/utils/log-cache-usage");
const model_resolver_1 = require("../../ai/services/model-resolver");
const statement_ai_validator_1 = require("./statement-ai.validator");
exports.INFERENCE_TIMEOUT_MS = 20_000;
exports.EXTRACTION_TIMEOUT_MS = 30_000;
const MODEL = model_resolver_1.CHEAP_MODEL;
let StatementAiService = StatementAiService_1 = class StatementAiService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(StatementAiService_1.name);
        const apiKey = this.configService.get('OPENAI_API_KEY');
        this.openai = apiKey ? new openai_1.default({ apiKey }) : null;
    }
    isEnabled() {
        return this.openai !== null;
    }
    async inferMapping(headers, sampleRows) {
        const content = await this.complete((0, statement_ai_prompt_1.buildMappingPrompt)(headers, sampleRows), exports.INFERENCE_TIMEOUT_MS, (0, statement_ai_prompt_1.buildMappingFormat)(headers));
        if (!content)
            return null;
        try {
            return (0, statement_ai_validator_1.validateMappingResponse)(content, headers);
        }
        catch (e) {
            this.logger.warn(`Statement mapping validation failed: ${this.describeError(e)}`);
            return null;
        }
    }
    async extractRows(pageTexts) {
        const out = [];
        for (const pageText of pageTexts) {
            if (!pageText.trim())
                continue;
            const content = await this.complete((0, statement_ai_prompt_1.buildExtractionPrompt)(pageText), exports.EXTRACTION_TIMEOUT_MS, statement_ai_prompt_1.EXTRACTION_FORMAT);
            if (!content)
                continue;
            try {
                out.push(...(0, statement_ai_validator_1.validateExtractedRows)(content));
            }
            catch (e) {
                this.logger.warn(`Statement row validation failed: ${this.describeError(e)}`);
            }
        }
        return out;
    }
    async complete(prompt, timeoutMs, responseFormat) {
        if (!this.openai)
            return null;
        try {
            const response = await this.openai.chat.completions.create({
                model: MODEL,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0,
                response_format: responseFormat,
            }, { timeout: timeoutMs });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'statement-import', response.usage);
            return response.choices?.[0]?.message?.content ?? null;
        }
        catch (e) {
            this.logger.warn(`Statement AI call failed: ${this.describeError(e)}`);
            return null;
        }
    }
    describeError(e) {
        return e instanceof Error ? (e.stack ?? e.message) : String(e);
    }
};
exports.StatementAiService = StatementAiService;
exports.StatementAiService = StatementAiService = StatementAiService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], StatementAiService);
//# sourceMappingURL=statement-ai.service.js.map