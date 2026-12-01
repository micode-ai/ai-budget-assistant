"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const import_bank_service_1 = require("./import-bank.service");
const ai_preview_service_1 = require("./ai-preview.service");
const ai_pdf_service_1 = require("./ai-pdf.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
const pdf_text_1 = require("./utils/pdf-text");
const SINGLE_PAGE_TEXT = 'Saldo poczatkowe: 1 000,00 PLN\n15.01.2026 BIEDRONKA -50,00\nSaldo koncowe: 950,00 PLN';
jest.mock('./utils/pdf-text', () => ({
    isPdfBuffer: () => true,
    extractPdfText: jest.fn(),
}));
const mockedExtractPdfText = pdf_text_1.extractPdfText;
const ROWS = [{ date: '2026-01-15', amount: -50, currencyCode: 'PLN', description: 'Biedronka' }];
function buildService(overrides = {}) {
    const prisma = {
        account: {
            findUnique: jest.fn().mockResolvedValue({ aiImportConsentAt: new Date(), encryptionTier: 0 }),
            update: jest.fn(),
        },
        expense: { findMany: jest.fn().mockResolvedValue([]) },
        income: { findMany: jest.fn().mockResolvedValue([]) },
        currencyExchange: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const cache = { get: jest.fn().mockResolvedValue(0), set: jest.fn() };
    const ai = {
        isEnabled: () => true,
        inferMapping: jest.fn(),
        extractRows: jest.fn().mockResolvedValue(overrides.rows ?? ROWS),
    };
    const subscriptions = {
        getCurrent: jest.fn().mockResolvedValue({ tier: overrides.tier ?? 'pro' }),
        getUsageStats: jest.fn().mockResolvedValue({
            aiRequestsUsed: overrides.usage?.used ?? 0,
            aiRequestsLimit: overrides.usage?.limit ?? 300,
        }),
        trackAiUsage: jest.fn().mockResolvedValue(undefined),
    };
    const signatures = {
        find: jest.fn().mockResolvedValue(null),
        record: jest.fn(),
        confirm: jest.fn(),
        markCorrected: jest.fn(),
    };
    const dedup = new import_bank_dedup_service_1.ImportBankDedupService(prisma);
    const aiPreview = new ai_preview_service_1.ImportBankAiPreviewService(prisma, cache, signatures, ai, dedup);
    const aiPdf = new ai_pdf_service_1.ImportBankAiPdfService(ai, subscriptions, subscriptions, aiPreview, dedup);
    const service = new import_bank_service_1.ImportBankService(prisma, { create: jest.fn() }, { findByFingerprint: jest.fn().mockResolvedValue(null), rekey: jest.fn().mockResolvedValue(undefined) }, { sendMessage: jest.fn() }, { checkExpenseBatch: jest.fn() }, { getRulesMap: jest.fn().mockResolvedValue(new Map()) }, signatures, aiPreview, aiPdf, dedup);
    return { service, ai, subscriptions };
}
describe('AI PDF extraction path', () => {
    beforeEach(() => {
        mockedExtractPdfText.mockReset();
        mockedExtractPdfText.mockImplementation(() => Promise.resolve(SINGLE_PAGE_TEXT));
    });
    it('extracts rows and tracks AI usage for a Pro account', async () => {
        const { service, subscriptions } = buildService();
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('parsed');
        expect(res.detectedBankId).toBe('ai');
        expect(res.totalRows).toBe(1);
        expect(res.extractionWarning).toBeUndefined();
        expect(subscriptions.trackAiUsage).toHaveBeenCalledWith('user', 'ocr', 2.0, 'acc');
    });
    it('tracks AI usage exactly once on a successful extraction (never billed twice, never billed on failure)', async () => {
        const { service, subscriptions } = buildService();
        await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(subscriptions.trackAiUsage).toHaveBeenCalledTimes(1);
    });
    it('rejects a free account with a TIER_REQUIRED payload', async () => {
        const { service, ai } = buildService({ tier: 'free' });
        await expect(service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {})).rejects.toMatchObject({
            status: 403,
            response: { code: 'TIER_REQUIRED', requiredTier: 'pro' },
        });
        expect(ai.extractRows).not.toHaveBeenCalled();
    });
    it('rejects a Pro account whose monthly AI usage is already exhausted, before extractRows is called and without billing', async () => {
        const { service, ai, subscriptions } = buildService({ usage: { used: 300, limit: 300 } });
        await expect(service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {})).rejects.toMatchObject({
            status: 403,
            response: { code: 'TIER_REQUIRED' },
        });
        expect(ai.extractRows).not.toHaveBeenCalled();
        expect(subscriptions.trackAiUsage).not.toHaveBeenCalled();
    });
    it('allows an extraction that still fits under the remaining quota', async () => {
        const { service } = buildService({ usage: { used: 298, limit: 300 } });
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('parsed');
    });
    it('flags balance_mismatch when rows do not add up', async () => {
        const { service } = buildService({
            rows: [{ date: '2026-01-15', amount: -10, currencyCode: 'PLN', description: 'partial' }],
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('parsed');
        expect(res.extractionWarning).toBe('balance_mismatch');
    });
    it('falls back to needs_picker when extraction yields nothing', async () => {
        const { service } = buildService({ rows: [] });
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('needs_picker');
    });
    it('caps pages at MAX_PDF_PAGES (20) and reports the drop', async () => {
        const manyPages = Array.from({ length: 25 }, (_, i) => `Page ${i + 1} content`);
        mockedExtractPdfText
            .mockImplementationOnce(() => Promise.resolve(SINGLE_PAGE_TEXT))
            .mockImplementationOnce(() => Promise.resolve(manyPages.join('\f')));
        const { service, ai } = buildService();
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('parsed');
        expect(res.droppedPages).toBe(5);
        expect(res.extractionWarning).toBe('pages_truncated');
        expect(ai.extractRows).toHaveBeenCalledTimes(1);
        expect(ai.extractRows.mock.calls[0][0]).toHaveLength(20);
    });
    it('degrades to needs_picker (never a 5xx) when the paginated re-extraction throws', async () => {
        mockedExtractPdfText
            .mockImplementationOnce(() => Promise.resolve(SINGLE_PAGE_TEXT))
            .mockImplementationOnce(() => Promise.reject(new Error('boom')));
        const { service, ai, subscriptions } = buildService();
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('needs_picker');
        expect(ai.extractRows).not.toHaveBeenCalled();
        expect(subscriptions.trackAiUsage).not.toHaveBeenCalled();
    });
    it('reports droppedPages and pages_truncated even when the (truncated) extraction yields nothing', async () => {
        const manyPages = Array.from({ length: 22 }, (_, i) => `Page ${i + 1} content`);
        mockedExtractPdfText
            .mockImplementationOnce(() => Promise.resolve(SINGLE_PAGE_TEXT))
            .mockImplementationOnce(() => Promise.resolve(manyPages.join('\f')));
        const { service } = buildService({ rows: [] });
        const res = await service.parsePreview('acc', 'user', Buffer.from('%PDF-1.7'), {});
        expect(res.status).toBe('needs_picker');
        expect(res.droppedPages).toBe(2);
        expect(res.extractionWarning).toBe('pages_truncated');
    });
});
//# sourceMappingURL=ai-pdf.service.spec.js.map