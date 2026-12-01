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
var ImportBankAiPreviewService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBankAiPreviewService = void 0;
exports.parseInferenceQuotaEnv = parseInferenceQuotaEnv;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const signature_service_1 = require("./ai/signature.service");
const statement_ai_service_1 = require("./ai/statement-ai.service");
const statement_ai_prompt_1 = require("./ai/statement-ai.prompt");
const column_mapping_1 = require("./utils/column-mapping");
const csv_preview_1 = require("./utils/csv-preview");
const registry_1 = require("./parsers/registry");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
let ImportBankAiPreviewService = ImportBankAiPreviewService_1 = class ImportBankAiPreviewService {
    constructor(prisma, cache, signatures, statementAi, dedup) {
        this.prisma = prisma;
        this.cache = cache;
        this.signatures = signatures;
        this.statementAi = statementAi;
        this.dedup = dedup;
    }
    async tryAiMapping(accountId, userId, text, headers, fingerprint, delimiter) {
        const universal = (0, registry_1.getParserById)('universal');
        const defaultCurrency = await this.resolveDefaultCurrency(userId);
        const aiSampleRows = (0, csv_preview_1.peekSampleRows)(text, statement_ai_prompt_1.MAX_SAMPLE_ROWS, delimiter);
        const picker = () => ({
            status: 'needs_picker',
            headers,
            sampleRows: aiSampleRows,
            headerFingerprint: fingerprint,
            supportedBanks: registry_1.PARSERS.filter((p) => p.id !== 'ai').map((p) => ({
                id: p.id,
                displayName: p.displayName,
            })),
        });
        const runUniversal = (mapping, amountFormat, dateFormat, usedDelimiter, currency) => {
            try {
                return universal.parse(text, {
                    columnMapping: mapping,
                    delimiter: usedDelimiter,
                    amountFormat,
                    dateFormat,
                    defaultCurrency: currency,
                });
            }
            catch {
                return null;
            }
        };
        const stored = await this.signatures.find(fingerprint);
        if (stored) {
            const parsed = runUniversal(stored.mapping, stored.amountFormat, stored.dateFormat, stored.delimiter ?? delimiter, defaultCurrency);
            if (parsed && parsed.rows.length > 0) {
                const response = await this.dedup.buildPreviewResponse(accountId, universal, parsed.rows, (0, csv_preview_1.countParseFailures)(text, parsed.rows.length), fingerprint);
                return {
                    ...response,
                    aiInferred: true,
                    aiMapping: stored.mapping,
                    aiBankLabel: stored.bankLabel,
                    headers,
                    sampleRows: aiSampleRows,
                    delimiter: stored.delimiter ?? delimiter,
                    amountFormat: stored.amountFormat,
                    dateFormat: stored.dateFormat,
                    ...(stored.mapping.currency ? {} : { currencyAssumed: defaultCurrency }),
                };
            }
        }
        if (!this.statementAi.isEnabled())
            return picker();
        const consent = await this.resolveAiConsent(accountId);
        if (consent === 'unsupported')
            return picker();
        if (consent === 'needs_consent') {
            return {
                status: 'needs_ai_consent',
                headers,
                sampleRows: aiSampleRows,
                headerFingerprint: fingerprint,
            };
        }
        if (!(await this.consumeInferenceQuota(accountId)))
            return picker();
        const inferred = await this.statementAi.inferMapping(headers, aiSampleRows);
        if (!inferred)
            return picker();
        const parsed = runUniversal(inferred.mapping, inferred.amountFormat, inferred.dateFormat, delimiter, defaultCurrency);
        if (!parsed || parsed.rows.length === 0) {
            return {
                status: 'needs_mapping',
                headers,
                sampleRows: aiSampleRows,
                headerFingerprint: fingerprint,
                aiInferred: true,
                aiMapping: inferred.mapping,
                aiBankLabel: inferred.bankLabel,
            };
        }
        await this.signatures.record({
            headerFingerprint: fingerprint,
            mapping: inferred.mapping,
            delimiter,
            amountFormat: inferred.amountFormat,
            dateFormat: inferred.dateFormat,
            bankLabel: inferred.bankLabel,
        });
        const response = await this.dedup.buildPreviewResponse(accountId, universal, parsed.rows, (0, csv_preview_1.countParseFailures)(text, parsed.rows.length), fingerprint);
        return {
            ...response,
            aiInferred: true,
            aiMapping: inferred.mapping,
            aiBankLabel: inferred.bankLabel,
            headers,
            sampleRows: aiSampleRows,
            delimiter,
            amountFormat: inferred.amountFormat,
            dateFormat: inferred.dateFormat,
            ...(inferred.mapping.currency ? {} : { currencyAssumed: defaultCurrency }),
        };
    }
    async getConsentAccount(accountId) {
        return this.prisma.account.findUnique({
            where: { id: accountId },
            select: { aiImportConsentAt: true, encryptionTier: true },
        });
    }
    async resolveAiConsent(accountId) {
        const account = await this.getConsentAccount(accountId);
        if (!account)
            return 'unsupported';
        if (account.encryptionTier === 2)
            return 'unsupported';
        return account.aiImportConsentAt ? 'ok' : 'needs_consent';
    }
    async grantAiConsent(accountId) {
        const account = await this.getConsentAccount(accountId);
        if (!account || account.encryptionTier === 2) {
            throw new common_1.BadRequestException({
                code: 'E2EE_UNSUPPORTED',
                message: 'AI import is unavailable for fully encrypted accounts',
            });
        }
        await this.prisma.account.update({
            where: { id: accountId },
            data: { aiImportConsentAt: new Date() },
        });
        return { ok: true };
    }
    async consumeInferenceQuota(accountId) {
        const day = new Date().toISOString().slice(0, 10);
        const key = `aiimp:${accountId}:${day}`;
        const used = (await this.cache.get(key)) ?? 0;
        if (used >= ImportBankAiPreviewService_1.MAX_INFERENCES_PER_DAY)
            return false;
        await this.cache.set(key, used + 1, 24 * 60 * 60);
        return true;
    }
    async resolveDefaultCurrency(userId) {
        try {
            const user = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { currencyCode: true },
            });
            return user?.currencyCode ?? 'PLN';
        }
        catch {
            return 'PLN';
        }
    }
    async isMappingCorrection(headerFingerprint, mapping) {
        if (!mapping)
            return false;
        try {
            const stored = await this.signatures.find(headerFingerprint);
            return !!stored && !(0, column_mapping_1.columnMappingsEqual)(stored.mapping, mapping);
        }
        catch {
            return false;
        }
    }
};
exports.ImportBankAiPreviewService = ImportBankAiPreviewService;
ImportBankAiPreviewService.MAX_INFERENCES_PER_DAY = parseInferenceQuotaEnv(process.env.AI_IMPORT_MAX_INFERENCES_PER_DAY);
exports.ImportBankAiPreviewService = ImportBankAiPreviewService = ImportBankAiPreviewService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        signature_service_1.SignatureService,
        statement_ai_service_1.StatementAiService,
        import_bank_dedup_service_1.ImportBankDedupService])
], ImportBankAiPreviewService);
function parseInferenceQuotaEnv(raw, fallback = 20) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
}
//# sourceMappingURL=ai-preview.service.js.map