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
var ImportBankService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBankService = void 0;
const common_1 = require("@nestjs/common");
const group_budget_mirror_service_1 = require("../groups/group-budget-mirror.service");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const import_batches_service_1 = require("../import-batches/import-batches.service");
const mapping_service_1 = require("./mapping/mapping.service");
const telegram_service_1 = require("../telegram/telegram.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const merchant_rules_service_1 = require("../merchant-rules/merchant-rules.service");
const merchants_pl_1 = require("./merchants/merchants-pl");
const encoding_1 = require("./utils/encoding");
const pdf_text_1 = require("./utils/pdf-text");
const xlsx_to_csv_1 = require("./utils/xlsx-to-csv");
const header_fingerprint_1 = require("./utils/header-fingerprint");
const delimiter_1 = require("./utils/delimiter");
const csv_preview_1 = require("./utils/csv-preview");
const signature_service_1 = require("./ai/signature.service");
const ai_preview_service_1 = require("./ai-preview.service");
const ai_pdf_service_1 = require("./ai-pdf.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
const import_bank_category_util_1 = require("./import-bank-category.util");
const registry_1 = require("./parsers/registry");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const INSERT_CHUNK_SIZE = 1000;
const COMMIT_TX_TIMEOUT_MS = 120_000;
async function insertInChunks(createMany, rows) {
    let count = 0;
    for (let i = 0; i < rows.length; i += INSERT_CHUNK_SIZE) {
        count += (await createMany(rows.slice(i, i + INSERT_CHUNK_SIZE))).count;
    }
    return count;
}
let ImportBankService = ImportBankService_1 = class ImportBankService {
    constructor(prisma, importBatches, mapping, telegram, anomaly, merchantRules, signatures, aiPreview, aiPdf, dedup, groupMirror) {
        this.prisma = prisma;
        this.importBatches = importBatches;
        this.mapping = mapping;
        this.telegram = telegram;
        this.anomaly = anomaly;
        this.merchantRules = merchantRules;
        this.signatures = signatures;
        this.aiPreview = aiPreview;
        this.aiPdf = aiPdf;
        this.dedup = dedup;
        this.groupMirror = groupMirror;
        this.logger = new common_1.Logger(ImportBankService_1.name);
    }
    async requestBank(user, dto, file) {
        const esc = (s) => (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const lines = [
            '🏦 <b>New bank import request</b>',
            '',
            `Bank: <b>${esc(dto.bankName)}</b>`,
            `From: ${esc(user.name)} (${esc(user.email)})`,
        ];
        if (dto.notes?.trim())
            lines.push('', `Notes: ${esc(dto.notes.trim())}`);
        if (file)
            lines.push('', `Attached: ${esc(file.originalname)} (${Math.round(file.size / 1024)} KB)`);
        const sent = await this.telegram.sendMessage(lines.join('\n'));
        if (file?.buffer?.length) {
            await this.telegram.sendDocument(file.buffer, file.originalname || 'statement', `Sample statement for: ${esc(dto.bankName)}`);
        }
        return { ok: sent };
    }
    async parsePreview(accountId, userId, fileBuffer, opts) {
        if ((0, pdf_text_1.isPdfBuffer)(fileBuffer)) {
            return this.parsePdfPreview(accountId, userId, fileBuffer, opts);
        }
        let text;
        if ((0, xlsx_to_csv_1.isXlsxBuffer)(fileBuffer)) {
            try {
                text = await (0, xlsx_to_csv_1.xlsxToCsv)(fileBuffer);
            }
            catch {
                throw new common_1.BadRequestException({ code: 'PARSE_FAILED', message: 'Unreadable spreadsheet' });
            }
        }
        else {
            try {
                text = (0, encoding_1.decodeCsvBuffer)(fileBuffer, opts.encoding ?? 'auto');
            }
            catch {
                throw new common_1.BadRequestException({ code: 'ENCODING_UNKNOWN' });
            }
        }
        const delimiter = (0, delimiter_1.sniffDelimiter)(text);
        const headers = (0, csv_preview_1.peekHeaders)(text, delimiter);
        const sampleRows = (0, csv_preview_1.peekSampleRows)(text, 3, delimiter);
        const fingerprint = (0, header_fingerprint_1.headerFingerprint)(headers);
        let parser;
        let columnMapping;
        if (opts.mappingId) {
            const saved = await this.prisma.csvImportMapping.findFirst({
                where: { id: opts.mappingId, accountId },
            });
            if (!saved)
                throw new common_1.BadRequestException('Mapping not found');
            parser =
                (0, registry_1.getParserById)((saved.bankId ?? 'universal')) ??
                    (0, registry_1.getParserById)('universal');
            columnMapping = saved.mapping;
        }
        else if (opts.bankId) {
            parser = (0, registry_1.getParserById)(opts.bankId);
            if (!parser)
                throw new common_1.BadRequestException('Unknown bankId');
        }
        else {
            let saved = await this.mapping.findByFingerprint(accountId, fingerprint);
            if (!saved && delimiter !== ';') {
                const legacyFingerprint = (0, header_fingerprint_1.headerFingerprint)((0, csv_preview_1.peekHeaders)(text, ';'));
                saved = await this.mapping.findByFingerprint(accountId, legacyFingerprint);
                if (saved) {
                    void this.mapping
                        .rekey(saved.id, fingerprint)
                        .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ImportBankService.rekeyMapping'));
                }
            }
            if (saved) {
                parser =
                    (0, registry_1.getParserById)((saved.bankId ?? 'universal')) ??
                        (0, registry_1.getParserById)('universal');
                columnMapping = saved.mapping;
            }
            else {
                parser = (0, registry_1.detectParser)(headers, sampleRows);
            }
        }
        if (opts.inlineMapping) {
            parser = (0, registry_1.getParserById)('universal');
            columnMapping = opts.inlineMapping;
        }
        if (!parser) {
            return this.aiPreview.tryAiMapping(accountId, userId, text, headers, fingerprint, delimiter);
        }
        let parsed;
        try {
            parsed = parser.parse(text, {
                columnMapping,
                delimiter: opts.delimiter,
                amountFormat: opts.amountFormat,
                dateFormat: opts.dateFormat,
            });
        }
        catch (e) {
            throw new common_1.BadRequestException({ code: 'PARSE_FAILED', message: e.message });
        }
        const userPicked = Boolean(opts.bankId) && !opts.mappingId && !opts.inlineMapping;
        if (userPicked && parsed.rows.length === 0) {
            this.logger.warn(`Picked parser "${parser.id}" parsed 0 rows; falling back (headers: ${headers.length})`);
            const detected = (0, registry_1.detectParser)(headers, sampleRows);
            if (detected && detected.id !== parser.id) {
                const reparsed = detected.parse(text, { delimiter: opts.delimiter });
                if (reparsed.rows.length > 0) {
                    const errors = (0, csv_preview_1.countParseFailures)(text, reparsed.rows.length);
                    return this.dedup.buildPreviewResponse(accountId, detected, reparsed.rows, errors, fingerprint);
                }
            }
            return this.aiPreview.tryAiMapping(accountId, userId, text, headers, fingerprint, delimiter);
        }
        const parseErrors = (0, csv_preview_1.countParseFailures)(text, parsed.rows.length);
        return this.dedup.buildPreviewResponse(accountId, parser, parsed.rows, parseErrors, fingerprint);
    }
    async parsePdfPreview(accountId, userId, fileBuffer, opts) {
        let text;
        try {
            text = await (0, pdf_text_1.extractPdfText)(fileBuffer);
        }
        catch (e) {
            throw new common_1.BadRequestException({ code: 'PARSE_FAILED', message: e.message });
        }
        const lines = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
        let parser;
        if (opts.bankId) {
            parser = (0, registry_1.getParserById)(opts.bankId);
            if (!parser)
                throw new common_1.BadRequestException('Unknown bankId');
            if ((parser.format ?? 'csv') !== 'pdf') {
                throw new common_1.BadRequestException({ code: 'PARSE_FAILED', message: 'Selected bank does not accept PDF' });
            }
        }
        else {
            parser = (0, registry_1.detectPdfParser)(lines);
        }
        if (!parser) {
            return this.aiPdf.tryAiExtraction(accountId, userId, text, lines, fileBuffer);
        }
        let parsed;
        try {
            parsed = parser.parse(text);
        }
        catch (e) {
            throw new common_1.BadRequestException({ code: 'PARSE_FAILED', message: e.message });
        }
        return this.dedup.buildPreviewResponse(accountId, parser, parsed.rows, 0);
    }
    async commit(accountId, userId, dto) {
        const toImport = dto.rows.filter((r) => !r.alreadyImported);
        let createdExpenses = 0;
        let createdIncomes = 0;
        let createdExchanges = 0;
        let skippedDuplicates = 0;
        let batchId;
        const createdExpenseIds = [];
        const categoryCache = new Map();
        const source = `bank:${dto.bankId ?? 'universal'}`;
        const merchantRulesMap = await this.merchantRules.getRulesMap(accountId);
        const rowsToInsert = await this.dedup.dropDuplicateRows(accountId, toImport);
        skippedDuplicates += toImport.length - rowsToInsert.length;
        await (0, import_bank_category_util_1.preloadCategories)(this.prisma, accountId, rowsToInsert, categoryCache);
        await this.prisma.$transaction(async (tx) => {
            batchId = await this.importBatches.createBatch(tx, { accountId, userId, source });
            const expenses = [];
            const incomes = [];
            const exchanges = [];
            for (const row of rowsToInsert) {
                if (row.kind === 'expense') {
                    const normalizedMerchant = row.merchant?.trim().toLowerCase();
                    const userRuleCategoryId = normalizedMerchant ? merchantRulesMap.get(normalizedMerchant) ?? null : null;
                    const categoryId = userRuleCategoryId ?? await (0, import_bank_category_util_1.resolveCategoryId)(tx, accountId, row.suggestedCategoryName, categoryCache, 'expense');
                    const id = (0, crypto_1.randomUUID)();
                    expenses.push({
                        id,
                        accountId,
                        userId,
                        clientId: (0, crypto_1.randomUUID)(),
                        amount: row.amount,
                        currencyCode: row.currencyCode,
                        description: row.description,
                        merchant: (0, merchants_pl_1.normalizeMerchantPL)(row.merchant) ?? null,
                        date: new Date(row.date),
                        source: 'import',
                        externalRef: row.externalRef,
                        importBatchId: batchId,
                        ...(categoryId ? { categoryId } : {}),
                    });
                    createdExpenseIds.push(id);
                }
                else if (row.kind === 'income') {
                    const categoryId = await (0, import_bank_category_util_1.resolveCategoryId)(tx, accountId, row.suggestedCategoryName, categoryCache, 'income');
                    incomes.push({
                        accountId,
                        userId,
                        clientId: (0, crypto_1.randomUUID)(),
                        amount: row.amount,
                        currencyCode: row.currencyCode,
                        description: row.description,
                        date: new Date(row.date),
                        externalRef: row.externalRef,
                        importBatchId: batchId,
                        ...(categoryId ? { categoryId } : {}),
                    });
                }
                else if (row.kind === 'fx') {
                    exchanges.push({
                        accountId,
                        userId,
                        clientId: (0, crypto_1.randomUUID)(),
                        fromCurrency: row.fxFromCurrency,
                        toCurrency: row.fxToCurrency,
                        fromAmount: row.fxFromAmount,
                        toAmount: row.fxToAmount,
                        exchangeRate: row.fxRate ?? 0,
                        date: new Date(row.date),
                        externalRef: row.externalRef,
                        importBatchId: batchId,
                    });
                }
            }
            createdExpenses = await insertInChunks((data) => tx.expense.createMany({ data }), expenses);
            createdIncomes = await insertInChunks((data) => tx.income.createMany({ data }), incomes);
            createdExchanges = await insertInChunks((data) => tx.currencyExchange.createMany({ data }), exchanges);
            await this.importBatches.finalizeBatch(tx, batchId, createdExpenses + createdIncomes + createdExchanges);
        }, { timeout: COMMIT_TX_TIMEOUT_MS, maxWait: 10_000 });
        this.anomaly
            .checkExpenseBatch(accountId, userId, createdExpenseIds)
            .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ImportBankService.checkExpenseBatch'));
        if (createdExpenses + createdIncomes > 0)
            this.groupMirror?.afterPersonalWrite(accountId, userId);
        let savedMappingId;
        if (dto.saveMapping && dto.mapping && dto.headerFingerprint) {
            const saved = await this.mapping.create(accountId, {
                name: dto.saveMapping.name,
                headerFingerprint: dto.headerFingerprint,
                bankId: dto.bankId,
                mapping: dto.mapping,
                delimiter: dto.delimiter,
                encoding: dto.encoding,
                amountFormat: dto.amountFormat,
                dateFormat: dto.dateFormat,
            });
            savedMappingId = saved.id;
        }
        if (dto.headerFingerprint) {
            const isCorrection = await this.aiPreview.isMappingCorrection(dto.headerFingerprint, dto.mapping);
            if (isCorrection) {
                void this.signatures
                    .markCorrected(dto.headerFingerprint)
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ImportBankService.markCorrected'));
            }
            else {
                void this.signatures
                    .confirm(dto.headerFingerprint)
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ImportBankService.confirmSignature'));
            }
        }
        return {
            createdExpenses,
            createdIncomes,
            createdExchanges,
            skippedDuplicates,
            parseErrors: 0,
            savedMappingId,
            batchId,
        };
    }
};
exports.ImportBankService = ImportBankService;
exports.ImportBankService = ImportBankService = ImportBankService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(10, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        import_batches_service_1.ImportBatchesService,
        mapping_service_1.MappingService,
        telegram_service_1.TelegramService,
        anomaly_service_1.AnomalyService,
        merchant_rules_service_1.MerchantRulesService,
        signature_service_1.SignatureService,
        ai_preview_service_1.ImportBankAiPreviewService,
        ai_pdf_service_1.ImportBankAiPdfService,
        import_bank_dedup_service_1.ImportBankDedupService,
        group_budget_mirror_service_1.GroupBudgetMirrorService])
], ImportBankService);
//# sourceMappingURL=import-bank.service.js.map