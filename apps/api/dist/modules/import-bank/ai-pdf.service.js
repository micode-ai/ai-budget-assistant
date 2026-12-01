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
var ImportBankAiPdfService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBankAiPdfService = void 0;
const common_1 = require("@nestjs/common");
const pdf_text_1 = require("./utils/pdf-text");
const ai_statement_parser_1 = require("./parsers/ai-statement.parser");
const balance_check_1 = require("./ai/balance-check");
const statement_ai_service_1 = require("./ai/statement-ai.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const registry_1 = require("./parsers/registry");
const ai_preview_service_1 = require("./ai-preview.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
let ImportBankAiPdfService = ImportBankAiPdfService_1 = class ImportBankAiPdfService {
    constructor(statementAi, subscriptions, usage, aiPreview, dedup) {
        this.statementAi = statementAi;
        this.subscriptions = subscriptions;
        this.usage = usage;
        this.aiPreview = aiPreview;
        this.dedup = dedup;
        this.logger = new common_1.Logger(ImportBankAiPdfService_1.name);
    }
    async tryAiExtraction(accountId, userId, text, lines, fileBuffer) {
        const picker = () => ({
            status: 'needs_picker',
            headers: lines.slice(0, 20),
            sampleRows: [],
            supportedBanks: registry_1.PARSERS.filter((p) => p.id !== 'ai' && (p.format ?? 'csv') === 'pdf').map((p) => ({
                id: p.id,
                displayName: p.displayName,
            })),
        });
        if (!this.statementAi.isEnabled())
            return picker();
        const consent = await this.aiPreview.resolveAiConsent(accountId);
        if (consent === 'unsupported')
            return picker();
        if (consent === 'needs_consent') {
            return { status: 'needs_ai_consent', headers: lines.slice(0, 20), sampleRows: [] };
        }
        const subscription = await this.subscriptions.getCurrent(userId);
        if (subscription.tier !== 'pro' && subscription.tier !== 'business') {
            throw new common_1.ForbiddenException({
                code: 'TIER_REQUIRED',
                requiredTier: 'pro',
                currentTier: subscription.tier,
                message: 'AI PDF statement import requires Pro',
            });
        }
        const usage = await this.usage.getUsageStats(userId);
        if (usage.aiRequestsLimit !== -1 && usage.aiRequestsUsed + ImportBankAiPdfService_1.AI_PDF_EXTRACTION_COST > usage.aiRequestsLimit) {
            throw new common_1.ForbiddenException({
                code: 'TIER_REQUIRED',
                requiredTier: subscription.tier === 'pro' ? 'business' : 'pro',
                currentTier: subscription.tier,
                message: 'AI usage limit reached for this billing period',
            });
        }
        let paginated;
        try {
            paginated = await (0, pdf_text_1.extractPdfText)(fileBuffer, ImportBankAiPdfService_1.PAGE_JOINER);
        }
        catch (e) {
            this.logger.warn(`PDF re-extraction for pagination failed: ${e?.message ?? e}`);
            return picker();
        }
        const allPages = paginated.split(ImportBankAiPdfService_1.PAGE_JOINER).filter((p) => p.trim());
        const pages = allPages.slice(0, ImportBankAiPdfService_1.MAX_PDF_PAGES);
        const droppedPages = allPages.length - pages.length;
        const rows = await this.statementAi.extractRows(pages);
        if (rows.length === 0) {
            return {
                ...picker(),
                ...(droppedPages > 0 ? { extractionWarning: 'pages_truncated', droppedPages } : {}),
            };
        }
        await this.usage.trackAiUsage(userId, 'ocr', ImportBankAiPdfService_1.AI_PDF_EXTRACTION_COST, accountId);
        const parsed = (0, ai_statement_parser_1.toParserResult)(rows);
        const aiParser = (0, registry_1.getParserById)('ai');
        const response = await this.dedup.buildPreviewResponse(accountId, aiParser, parsed.rows, 0);
        const warning = droppedPages > 0
            ? 'pages_truncated'
            : (0, balance_check_1.reconcile)(rows, (0, balance_check_1.findStatementBalances)(text));
        return {
            ...response,
            aiInferred: true,
            ...(warning ? { extractionWarning: warning } : {}),
            ...(droppedPages > 0 ? { droppedPages } : {}),
        };
    }
};
exports.ImportBankAiPdfService = ImportBankAiPdfService;
ImportBankAiPdfService.MAX_PDF_PAGES = (0, ai_preview_service_1.parseInferenceQuotaEnv)(process.env.AI_IMPORT_MAX_PDF_PAGES);
ImportBankAiPdfService.AI_PDF_EXTRACTION_COST = 2.0;
ImportBankAiPdfService.PAGE_JOINER = '\f';
exports.ImportBankAiPdfService = ImportBankAiPdfService = ImportBankAiPdfService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [statement_ai_service_1.StatementAiService,
        subscriptions_service_1.SubscriptionsService,
        usage_tracking_service_1.UsageTrackingService,
        ai_preview_service_1.ImportBankAiPreviewService,
        import_bank_dedup_service_1.ImportBankDedupService])
], ImportBankAiPdfService);
//# sourceMappingURL=ai-pdf.service.js.map