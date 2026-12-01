"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const import_bank_service_1 = require("./import-bank.service");
const ai_preview_service_1 = require("./ai-preview.service");
const ai_pdf_service_1 = require("./ai-pdf.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
const CSV = 'Data;Kwota;Opis\n2026-01-15;-50,00;Biedronka\n2026-01-16;1200,00;Wyplata';
const CSV_WITH_CURRENCY = 'Data;Kwota;Waluta;Opis\n2026-01-15;-50,00;EUR;Biedronka\n2026-01-16;1200,00;EUR;Wyplata';
function buildService(overrides = {}) {
    const prisma = {
        account: {
            findUnique: jest.fn().mockResolvedValue({
                aiImportConsentAt: overrides.consentAt ?? null,
                encryptionTier: overrides.encryptionTier ?? 0,
            }),
            update: jest.fn(),
        },
        user: {
            findUnique: jest.fn().mockResolvedValue(overrides.userCurrency === null ? null : { currencyCode: overrides.userCurrency ?? 'USD' }),
        },
        csvImportMapping: { findFirst: jest.fn().mockResolvedValue(null) },
        expense: { findMany: jest.fn().mockResolvedValue([]) },
        income: { findMany: jest.fn().mockResolvedValue([]) },
        currencyExchange: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const cache = {
        get: jest.fn().mockResolvedValue(overrides.quotaUsedToday ?? 0),
        set: jest.fn().mockResolvedValue(undefined),
    };
    const mapping = {
        findByFingerprint: jest.fn().mockResolvedValue(null),
        rekey: jest.fn().mockResolvedValue(undefined),
    };
    const signatures = {
        find: jest.fn().mockResolvedValue(overrides.signature ?? null),
        record: jest.fn(),
        confirm: jest.fn(),
        markCorrected: jest.fn(),
    };
    const ai = {
        isEnabled: jest.fn().mockReturnValue(true),
        inferMapping: jest.fn().mockResolvedValue(overrides.inferred ?? null),
        extractRows: jest.fn(),
    };
    const subscriptions = { getCurrent: jest.fn(), trackAiUsage: jest.fn() };
    const dedup = new import_bank_dedup_service_1.ImportBankDedupService(prisma);
    const aiPreview = new ai_preview_service_1.ImportBankAiPreviewService(prisma, cache, signatures, ai, dedup);
    const aiPdf = new ai_pdf_service_1.ImportBankAiPdfService(ai, subscriptions, subscriptions, aiPreview, dedup);
    const service = new import_bank_service_1.ImportBankService(prisma, { create: jest.fn() }, mapping, { sendMessage: jest.fn() }, { checkExpenseBatch: jest.fn() }, { getRulesMap: jest.fn().mockResolvedValue(new Map()) }, signatures, aiPreview, aiPdf, dedup);
    return { service, prisma, signatures, ai, cache, aiPreview };
}
const GOOD_INFERENCE = {
    mapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
    amountFormat: 'polish',
    dateFormat: 'auto',
    bankLabel: 'Test Bank',
};
describe('AI inference path', () => {
    it('asks for consent when no parser matches and consent is absent', async () => {
        const { service, ai } = buildService();
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_ai_consent');
        expect(res.headers).toEqual(['Data', 'Kwota', 'Opis']);
        expect(ai.inferMapping).not.toHaveBeenCalled();
    });
    it('infers and parses once consent is on file', async () => {
        const { service, ai, signatures } = buildService({
            consentAt: new Date(),
            inferred: GOOD_INFERENCE,
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(ai.inferMapping).toHaveBeenCalledTimes(1);
        expect(res.status).toBe('parsed');
        expect(res.aiInferred).toBe(true);
        expect(res.aiBankLabel).toBe('Test Bank');
        expect(res.totalRows).toBe(2);
        expect(signatures.record).toHaveBeenCalledTimes(1);
    });
    it('serves a stored signature WITHOUT calling the model', async () => {
        const { service, ai } = buildService({
            consentAt: new Date(),
            signature: {
                mapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
                delimiter: ';', amountFormat: 'polish', dateFormat: 'auto', bankLabel: 'Cached Bank',
            },
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(ai.inferMapping).not.toHaveBeenCalled();
        expect(res.status).toBe('parsed');
        expect(res.totalRows).toBe(2);
    });
    it('falls back to needs_picker when inference fails', async () => {
        const { service, signatures } = buildService({ consentAt: new Date(), inferred: null });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_picker');
        expect(signatures.record).not.toHaveBeenCalled();
    });
    it('does not store a signature when the mapping parses zero rows', async () => {
        const { service, signatures } = buildService({
            consentAt: new Date(),
            inferred: { ...GOOD_INFERENCE, mapping: { date: 'Opis', amount: 'Kwota', description: 'Opis' } },
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_mapping');
        expect(res.aiMapping).toBeDefined();
        expect(signatures.record).not.toHaveBeenCalled();
    });
    it('refuses a tier-2 E2EE account before calling the model', async () => {
        const { service, ai } = buildService({ consentAt: new Date(), encryptionTier: 2 });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_picker');
        expect(ai.inferMapping).not.toHaveBeenCalled();
    });
    it('degrades to needs_picker when the daily inference quota is spent', async () => {
        const { service, ai } = buildService({ consentAt: new Date(), quotaUsedToday: 20 });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_picker');
        expect(ai.inferMapping).not.toHaveBeenCalled();
    });
    it('does not spend quota when a stored signature answers the request', async () => {
        const { service, cache } = buildService({
            consentAt: new Date(),
            signature: {
                mapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
                delimiter: ';', amountFormat: 'polish', dateFormat: 'auto',
            },
        });
        await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(cache.set).not.toHaveBeenCalled();
    });
    it('never records consent from the preview path — even when inference is ready to run', async () => {
        const { service, prisma } = buildService({ inferred: GOOD_INFERENCE });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('needs_ai_consent');
        expect(prisma.account.update).not.toHaveBeenCalled();
    });
    it('sends the model more than 3 sample rows when the file has them (up to MAX_SAMPLE_ROWS)', async () => {
        const dataRows = Array.from({ length: 6 }, (_, i) => `2026-01-${10 + i};-${i + 1},00;Row ${i}`);
        const csv = ['Data;Kwota;Opis', ...dataRows].join('\n');
        const { service, ai } = buildService({ consentAt: new Date(), inferred: GOOD_INFERENCE });
        await service.parsePreview('acc', 'user', Buffer.from(csv), {});
        expect(ai.inferMapping).toHaveBeenCalledTimes(1);
        const sampleRowsArg = ai.inferMapping.mock.calls[0][1];
        expect(sampleRowsArg).toHaveLength(6);
    });
    it('echoes headers/sampleRows/delimiter/amountFormat/dateFormat on a fresh-inference success, so the mapper can re-open on the same context', async () => {
        const { service } = buildService({ consentAt: new Date(), inferred: GOOD_INFERENCE });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('parsed');
        expect(res.aiInferred).toBe(true);
        expect(res.headers).toEqual(['Data', 'Kwota', 'Opis']);
        expect(res.sampleRows).toEqual([
            ['2026-01-15', '-50,00', 'Biedronka'],
            ['2026-01-16', '1200,00', 'Wyplata'],
        ]);
        expect(res.delimiter).toBe(';');
        expect(res.amountFormat).toBe('polish');
        expect(res.dateFormat).toBe('auto');
    });
    it('echoes headers/sampleRows/delimiter/amountFormat/dateFormat on a stored-signature hit, so the mapper can re-open on the same context', async () => {
        const { service } = buildService({
            consentAt: new Date(),
            signature: {
                mapping: { date: 'Data', amount: 'Kwota', description: 'Opis' },
                delimiter: ';', amountFormat: 'polish', dateFormat: 'YYYY-MM-DD', bankLabel: 'Cached Bank',
            },
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('parsed');
        expect(res.totalRows).toBe(2);
        expect(res.headers).toEqual(['Data', 'Kwota', 'Opis']);
        expect(res.sampleRows?.length).toBeGreaterThan(0);
        expect(res.delimiter).toBe(';');
        expect(res.amountFormat).toBe('polish');
        expect(res.dateFormat).toBe('YYYY-MM-DD');
    });
    it('does not add headers/sampleRows/delimiter/amountFormat/dateFormat to a non-AI parsed response', async () => {
        const mbankCsv = [
            '#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji',
            '2026-01-16;2026-01-16;PLATNOSC KARTA;Zakupy;BIEDRONKA;PL999;-87,45 PLN;3113,05 PLN',
        ].join('\n');
        const { service } = buildService();
        const res = await service.parsePreview('acc', 'user', Buffer.from(mbankCsv), {});
        expect(res.status).toBe('parsed');
        expect(res.aiInferred).toBeUndefined();
        expect(res.headers).toBeUndefined();
        expect(res.sampleRows).toBeUndefined();
        expect(res.delimiter).toBeUndefined();
        expect(res.amountFormat).toBeUndefined();
        expect(res.dateFormat).toBeUndefined();
    });
    it('falls through to inference when a stored signature no longer parses this file', async () => {
        const { service, ai, signatures } = buildService({
            consentAt: new Date(),
            signature: {
                mapping: { date: 'NoSuchColumn', amount: 'Kwota', description: 'Opis' },
                delimiter: ';', amountFormat: 'polish', dateFormat: 'auto', bankLabel: 'Stale Bank',
            },
            inferred: GOOD_INFERENCE,
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(ai.inferMapping).toHaveBeenCalledTimes(1);
        expect(res.status).toBe('parsed');
        expect(res.aiInferred).toBe(true);
        expect(res.aiBankLabel).toBe('Test Bank');
        expect(res.totalRows).toBe(2);
        expect(signatures.record).toHaveBeenCalledTimes(1);
    });
});
describe('grantAiConsent (the single writer of consent)', () => {
    it('records consent for a normal account', async () => {
        const { aiPreview, prisma } = buildService();
        await expect(aiPreview.grantAiConsent('acc')).resolves.toEqual({ ok: true });
        expect(prisma.account.update).toHaveBeenCalledWith({
            where: { id: 'acc' },
            data: { aiImportConsentAt: expect.any(Date) },
        });
    });
    it('refuses a tier-2 E2EE account without writing anything', async () => {
        const { aiPreview, prisma } = buildService({ encryptionTier: 2 });
        await expect(aiPreview.grantAiConsent('acc')).rejects.toMatchObject({
            response: { code: 'E2EE_UNSUPPORTED' },
        });
        expect(prisma.account.update).not.toHaveBeenCalled();
    });
});
describe('currency assumption', () => {
    it('stamps the resolved user currency and sets currencyAssumed when the mapping has no currency column', async () => {
        const { service } = buildService({
            consentAt: new Date(),
            inferred: GOOD_INFERENCE,
            userCurrency: 'EUR',
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.status).toBe('parsed');
        expect(res.currencyAssumed).toBe('EUR');
        expect(res.rows.every((r) => r.currencyCode === 'EUR')).toBe(true);
    });
    it('leaves currencyAssumed unset and uses the file currency when the mapping has a currency column', async () => {
        const { service } = buildService({
            consentAt: new Date(),
            inferred: {
                ...GOOD_INFERENCE,
                mapping: { date: 'Data', amount: 'Kwota', description: 'Opis', currency: 'Waluta' },
            },
            userCurrency: 'EUR',
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV_WITH_CURRENCY), {});
        expect(res.status).toBe('parsed');
        expect(res.currencyAssumed).toBeUndefined();
        expect(res.rows.every((r) => r.currencyCode === 'EUR')).toBe(true);
    });
    it('falls back to PLN when the user lookup finds nothing', async () => {
        const { service } = buildService({
            consentAt: new Date(),
            inferred: GOOD_INFERENCE,
            userCurrency: null,
        });
        const res = await service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(res.currencyAssumed).toBe('PLN');
    });
});
describe('parseInferenceQuotaEnv (daily inference ceiling parsing)', () => {
    it('falls back to 20 when the env var is unset', () => {
        expect((0, ai_preview_service_1.parseInferenceQuotaEnv)(undefined)).toBe(20);
    });
    it('falls back to 20 when the env var is non-numeric, instead of silently disabling the ceiling', () => {
        expect((0, ai_preview_service_1.parseInferenceQuotaEnv)('not-a-number')).toBe(20);
    });
    it('honors a valid numeric override', () => {
        expect((0, ai_preview_service_1.parseInferenceQuotaEnv)('5')).toBe(5);
    });
});
describe('externalRef invariant', () => {
    it('produces byte-identical externalRefs for AI inference and manual mapping', async () => {
        const manualMapping = { date: 'Data', amount: 'Kwota', description: 'Opis' };
        const manual = await buildService().service.parsePreview('acc', 'user', Buffer.from(CSV), {
            inlineMapping: manualMapping,
            amountFormat: 'polish',
            dateFormat: 'auto',
        });
        const inferred = await buildService({
            consentAt: new Date(),
            inferred: GOOD_INFERENCE,
        }).service.parsePreview('acc', 'user', Buffer.from(CSV), {});
        expect(manual.rows).toHaveLength(2);
        expect(inferred.rows).toHaveLength(2);
        expect(inferred.rows.map((r) => r.externalRef)).toEqual(manual.rows.map((r) => r.externalRef));
        expect(inferred.detectedBankId).toBe('universal');
    });
});
//# sourceMappingURL=ai-preview.service.spec.js.map