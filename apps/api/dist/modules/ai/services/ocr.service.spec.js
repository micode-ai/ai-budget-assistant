"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ocr_service_1 = require("./ocr.service");
describe('buildCanonicalNameFallback', () => {
    it('preserves size discriminators: fat% and volume (original token order)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('MLEKO 3,2% ŁACIATE 1L')).toBe('MLEKO 3,2% ŁACIATE 1L');
    });
    it('preserves weight and skips purely numeric prefix', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('123 CHLEB 500G')).toBe('CHLEB 500G');
    });
    it('skips tokens shorter than 3 chars (unless size token)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('AB MLEKO')).toBe('MLEKO');
    });
    it('returns null when no suitable token exists', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('12 AB')).toBeNull();
    });
    it('returns null for empty string', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('')).toBeNull();
    });
    it('strips pack quantity (6SZT) but keeps per-unit volume (1L)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('MLEKO ŁACIATE 1L 6SZT')).toBe('MLEKO ŁACIATE 1L');
    });
    it('extracts per-unit size from multiplier+size token (4X130G → 130G)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('SERK DANIO TRUSKAWKOWY 4X130G')).toBe('SERK DANIO TRUSKAWKOWY 130G');
    });
    it('extracts per-unit size from × multiplier (6x0,5L)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('PIWO TYSKIE 6x0,5L')).toBe('PIWO TYSKIE 0,5L');
    });
    it('keeps alcohol and volume for beer/wine', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('PIWO TYSKIE 0,5L 4,7%')).toBe('PIWO TYSKIE 0,5L 4,7%');
    });
    it('caps at 3 text tokens but includes all size tokens', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('JOGURT ACTIVIA TRUSKAWKOWY BRZOSKWINIA 150G')).toBe('JOGURT ACTIVIA TRUSKAWKOWY 150G');
    });
    it('handles 1L (2-char) size token that was previously filtered by length check', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('SOK JABŁKOWY 1L')).toBe('SOK JABŁKOWY 1L');
    });
    it('filters bare multiplier without unit (4X alone)', () => {
        expect((0, ocr_service_1.buildCanonicalNameFallback)('BATONIK SNICKERS 4X')).toBe('BATONIK SNICKERS');
    });
});
const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
        chat: { completions: { create: mockChatCreate } },
    })),
}));
const BASE_PARSED_RECEIPT = {
    merchantName: 'Test Store',
    merchantAddress: null,
    merchantStreet: null,
    merchantCity: null,
    merchantPostalCode: null,
    merchantCountry: null,
    date: '2026-01-15',
    time: '12:00',
    items: [{ description: 'Item', totalPrice: 10 }],
    subtotal: 10,
    discount: null,
    deposit: null,
    tax: 0,
    total: 10,
    currency: 'USD',
    paymentMethod: 'card',
    confidence: 0.9,
    suggestedCategory: undefined,
};
describe('OcrService', () => {
    let service;
    let prisma;
    let configService;
    let receiptFinalizerMock;
    let receiptPdfMock;
    let subscriptionsMock;
    beforeEach(() => {
        mockChatCreate.mockReset();
        prisma = {
            category: { findMany: jest.fn().mockResolvedValue([]) },
            user: { findUnique: jest.fn().mockResolvedValue({ aiModel: null, language: 'en', timezone: 'UTC' }) },
        };
        configService = { get: jest.fn().mockReturnValue('sk-test') };
        receiptFinalizerMock = {
            finalizeReceipt: jest.fn().mockResolvedValue({ receiptItems: [], categorySplits: [], priceFindings: [] }),
        };
        receiptPdfMock = {
            extractText: jest.fn(),
            renderToPngs: jest.fn(),
        };
        subscriptionsMock = { recordAdditionalUsage: jest.fn().mockResolvedValue(undefined) };
        service = new ocr_service_1.OcrService(configService, prisma, receiptFinalizerMock, receiptPdfMock, subscriptionsMock);
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    });
    function mockOpenAiResponse(overrides = {}) {
        const parsed = { ...BASE_PARSED_RECEIPT, ...overrides };
        mockChatCreate.mockResolvedValue({
            choices: [{ message: { content: JSON.stringify(parsed) }, finish_reason: 'stop' }],
        });
        return parsed;
    }
    describe('validateAndNormalizeReceipt — a discount the lines already reflect', () => {
        const CONTEXT = { language: 'pl', todayIso: '2026-08-28' };
        const normalize = (over) => service.validateAndNormalizeReceipt({ ...BASE_PARSED_RECEIPT, ...over }, CONTEXT);
        it('keeps coupons larger than the amount due when the lines confirm them', () => {
            const result = normalize({
                items: [
                    { description: 'Item A', totalPrice: 1000 },
                    { description: 'Item B', totalPrice: 746.1 },
                ],
                subtotal: undefined,
                tax: 0,
                discount: 1660,
                total: 86.1,
            });
            expect(result.discount).toBe(1660);
        });
        it('still drops a discount larger than the amount due that the lines contradict', () => {
            const result = normalize({
                items: [
                    { description: 'Item A', totalPrice: 50 },
                    { description: 'Item B', totalPrice: 36.1 },
                ],
                subtotal: undefined,
                tax: 0,
                discount: 86.1,
                total: 86.1,
            });
            expect(result.discount).toBeNull();
        });
        it('clears the VAT a Sinsay receipt reported as a discount', () => {
            const result = normalize({
                items: [
                    { description: 'Kapcie Dziewczęce', totalPrice: 2.09 },
                    { description: 'Baleriny Dziewczęce', totalPrice: 13.99 },
                ],
                subtotal: 16.08,
                tax: 3.01,
                discount: 3.01,
                total: 16.08,
            });
            expect(result.discount).toBeNull();
        });
        it('clears an already-applied per-item opust a Rossmann receipt reported', () => {
            const result = normalize({
                items: [10.99, 10.99, 14.49, 5.59, 4.79].map((totalPrice, i) => ({ description: `Item ${i}`, totalPrice })),
                subtotal: 46.85,
                tax: 8.76,
                discount: 10,
                total: 46.85,
            });
            expect(result.discount).toBeNull();
        });
        it('keeps a correct discount when a large deposit is part of the total', () => {
            const result = normalize({
                items: [{ description: 'Goods', totalPrice: 100 }],
                subtotal: 100,
                tax: 8,
                discount: 40,
                deposit: 5,
                total: 65,
            });
            expect(result.discount).toBe(40);
            expect(result.deposit).toBe(5);
        });
        it('derives a missing discount net of the deposit', () => {
            const result = normalize({
                items: [{ description: 'Goods', totalPrice: 100 }],
                subtotal: 100,
                tax: 4,
                discount: null,
                deposit: 5,
                total: 65,
            });
            expect(result.discount).toBe(40);
        });
        it('keeps a real discount that gross lines actually need', () => {
            const result = normalize({
                items: [{ description: 'Goods', totalPrice: 152.2 }],
                subtotal: 152.2,
                tax: 9.23,
                discount: 55.05,
                deposit: 1,
                total: 98.15,
            });
            expect(result.discount).toBe(55.05);
            expect(result.deposit).toBe(1);
        });
        it('keeps the discount when the lines reconcile neither way, leaving it to the re-read', () => {
            const result = normalize({
                items: [{ description: 'Goods', totalPrice: 137.91 }],
                subtotal: 152.2,
                tax: 9.23,
                discount: 55.05,
                deposit: 1,
                total: 98.15,
            });
            expect(result.discount).toBe(55.05);
        });
    });
    describe('parseReceipt', () => {
        it('sends a vision request and hands the normalized parse to the finalizer', async () => {
            mockOpenAiResponse({ merchantName: 'Biedronka' });
            const result = await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(mockChatCreate).toHaveBeenCalledWith(expect.objectContaining({
                model: 'gpt-4.1',
                response_format: expect.objectContaining({ type: 'json_schema' }),
                messages: [
                    expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }),
                    expect.objectContaining({
                        role: 'user',
                        content: expect.arrayContaining([
                            expect.objectContaining({ type: 'image_url' }),
                        ]),
                    }),
                ],
            }));
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(expect.objectContaining({ merchantName: 'Biedronka' }), [], 'acc-1', 'user-1', {});
            expect(result).toEqual({
                receiptItems: [],
                categorySplits: [],
                priceFindings: [],
                fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
                possibleDuplicate: null,
            });
        });
        it('reports an already-saved duplicate: the same file first, else a likely match (ABA-603)', async () => {
            const exact = { kind: 'exact', expenseId: 'srv-9' };
            const likely = { kind: 'likely', expenseId: 'srv-7' };
            const receiptDuplicates = {
                findByFingerprint: jest.fn().mockResolvedValueOnce(exact).mockResolvedValueOnce(null),
                findLikely: jest.fn().mockResolvedValue(likely),
            };
            const withDup = new ocr_service_1.OcrService(configService, prisma, receiptFinalizerMock, receiptPdfMock, subscriptionsMock, receiptDuplicates);
            withDup.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
            mockOpenAiResponse({ merchantName: 'Biedronka' });
            const first = await withDup.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(first.possibleDuplicate).toBe(exact);
            expect(receiptDuplicates.findByFingerprint).toHaveBeenCalledWith('acc-1', first.fingerprint);
            expect(receiptDuplicates.findLikely).not.toHaveBeenCalled();
            mockOpenAiResponse({ merchantName: 'Biedronka' });
            const second = await withDup.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(second.possibleDuplicate).toBe(likely);
        });
        it('never logs the model response content, only its length and finish_reason', async () => {
            mockOpenAiResponse({ merchantName: 'SECRET-MERCHANT-XYZ' });
            await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            const logger = service.logger;
            const printed = [...logger.log.mock.calls, ...logger.warn.mock.calls, ...logger.error.mock.calls]
                .map((c) => String(c[0]))
                .join(' | ');
            expect(printed).not.toContain('SECRET-MERCHANT-XYZ');
            expect(printed).toMatch(/GPT response: \d+ chars, finish_reason: stop/);
        });
        it('throws when OpenAI returns no content', async () => {
            mockChatCreate.mockResolvedValue({ choices: [{ message: { content: null }, finish_reason: 'stop' }] });
            await expect(service.parseReceipt('base64imagedata', 'user-1', 'acc-1')).rejects.toThrow('No response from AI');
            expect(receiptFinalizerMock.finalizeReceipt).not.toHaveBeenCalled();
        });
    });
    describe('readReceipt — corrective re-read cost tracking', () => {
        function respondOnceWith(overrides = {}) {
            const parsed = { ...BASE_PARSED_RECEIPT, ...overrides };
            mockChatCreate.mockResolvedValueOnce({
                choices: [{ message: { content: JSON.stringify(parsed) }, finish_reason: 'stop' }],
            });
            return parsed;
        }
        it('does not track ocr_reread when the first reading reconciles', async () => {
            mockOpenAiResponse();
            await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(mockChatCreate).toHaveBeenCalledTimes(1);
            expect(subscriptionsMock.recordAdditionalUsage).not.toHaveBeenCalled();
        });
        it('records a distinct ocr_reread usage row when a corrective re-read is issued', async () => {
            respondOnceWith({ items: [{ description: 'Item', totalPrice: 5 }], subtotal: 5, total: 10 });
            respondOnceWith({ items: [{ description: 'Item', totalPrice: 10 }], subtotal: 10, total: 10 });
            await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(mockChatCreate).toHaveBeenCalledTimes(2);
            expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledTimes(1);
            expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledWith('user-1', ocr_service_1.OCR_REREAD_FEATURE_TYPE, 2.0, 'acc-1');
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(expect.objectContaining({ total: 10, subtotal: 10 }), [], 'acc-1', 'user-1', {});
        });
        it('still records the cost when the corrective re-read call itself fails', async () => {
            respondOnceWith({ items: [{ description: 'Item', totalPrice: 5 }], subtotal: 5, total: 10 });
            mockChatCreate.mockRejectedValueOnce(new Error('network blip'));
            await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');
            expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledWith('user-1', ocr_service_1.OCR_REREAD_FEATURE_TYPE, 2.0, 'acc-1');
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(expect.objectContaining({ total: 10, subtotal: 5 }), [], 'acc-1', 'user-1', {});
        });
    });
    describe('parseReceiptText (ABA-644: e-mail bodies)', () => {
        it('sends ONE plain-text user message: no image_url or file part, so nothing can be fetched', async () => {
            mockOpenAiResponse();
            await service.parseReceiptText('Total 12,50 PLN', 'user-1', 'acc-1', 'Source: forwarded e-mail from shop.pl');
            const call = mockChatCreate.mock.calls[0][0];
            expect(call.messages).toHaveLength(2);
            expect(typeof call.messages[1].content).toBe('string');
            expect(JSON.stringify(call)).not.toContain('image_url');
            expect(JSON.stringify(call)).not.toContain('"file"');
        });
        it('replaces every URL in the text with a placeholder before it reaches the model', async () => {
            mockOpenAiResponse();
            await service.parseReceiptText('Paragon 12,50 PLN https://track.example.com/open?id=1 and www.evil.test/x <img src="http://px.test/a.gif">', 'user-1', 'acc-1');
            const sent = mockChatCreate.mock.calls[0][0].messages[1].content;
            expect(sent).not.toMatch(/https?:\/\//);
            expect(sent).not.toContain('www.evil.test');
            expect(sent).toContain('[link]');
            expect(sent).toContain('12,50 PLN');
        });
        it('fingerprints the text by default, and the supplied source when given', async () => {
            const { createHash } = await Promise.resolve().then(() => require('crypto'));
            const sha = (v) => createHash('sha256').update(v).digest('hex');
            mockOpenAiResponse();
            const byText = await service.parseReceiptText('hello', 'user-1', 'acc-1');
            const bySource = await service.parseReceiptText('hello', 'user-1', 'acc-1', undefined, { fingerprintSource: 'cGRm' });
            expect(byText.fingerprint).toBe(sha(Buffer.from('hello').toString('base64')));
            expect(bySource.fingerprint).toBe(sha('cGRm'));
        });
    });
    describe('stripUrlsFromText', () => {
        it('leaves URL-free text untouched', () => {
            expect((0, ocr_service_1.stripUrlsFromText)('Mleko 3,20 zł')).toBe('Mleko 3,20 zł');
        });
    });
    describe('parseReceiptPdf', () => {
        it('uses the cheaper text-only path when the PDF has meaningful extracted text', async () => {
            receiptPdfMock.extractText.mockResolvedValue({
                text: 'A'.repeat(200),
                meaningfulTextLength: 200,
                hasMeaningfulText: true,
            });
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');
            expect(mockChatCreate).toHaveBeenCalledWith(expect.objectContaining({
                messages: [
                    expect.objectContaining({ role: 'system' }),
                    { role: 'user', content: expect.any(String) },
                ],
            }));
            expect(receiptPdfMock.renderToPngs).not.toHaveBeenCalled();
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalled();
        });
        it('ABA-642 audit: a text-layer PDF is NEVER attested, even when the caller leaves attest unset or true', async () => {
            receiptPdfMock.extractText.mockResolvedValue({ text: 'A'.repeat(200), meaningfulTextLength: 200, hasMeaningfulText: true });
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1', undefined, { attest: true });
            for (const call of receiptFinalizerMock.finalizeReceipt.mock.calls) {
                expect(call[4]).toMatchObject({ attest: false });
            }
        });
        it('ABA-642 audit: a scanned (rasterised) PDF honours the caller and may attest; attest:false is respected', async () => {
            receiptPdfMock.extractText.mockResolvedValue({ text: '', meaningfulTextLength: 0, hasMeaningfulText: false });
            receiptPdfMock.renderToPngs.mockResolvedValue([Buffer.from('fake-png')]);
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1', undefined, { attest: false });
            const [first, second] = receiptFinalizerMock.finalizeReceipt.mock.calls;
            expect(first[4].attest).not.toBe(false);
            expect(second[4]).toMatchObject({ attest: false });
        });
        it('ABA-642 audit: parseReceiptText never attests regardless of scanOptions', async () => {
            mockOpenAiResponse();
            await service.parseReceiptText('Total 12,50', 'user-1', 'acc-1', undefined, { scanOptions: { attest: true } });
            expect(receiptFinalizerMock.finalizeReceipt.mock.calls[0][4]).toMatchObject({ attest: false });
        });
        it('renders pages to PNG and sends a vision request for a scanned PDF', async () => {
            receiptPdfMock.extractText.mockResolvedValue({ text: '', meaningfulTextLength: 0, hasMeaningfulText: false });
            receiptPdfMock.renderToPngs.mockResolvedValue([Buffer.from('fake-png')]);
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');
            expect(receiptPdfMock.renderToPngs).toHaveBeenCalled();
            expect(mockChatCreate).toHaveBeenCalledWith(expect.objectContaining({
                messages: [
                    expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }),
                    expect.objectContaining({
                        content: expect.arrayContaining([expect.objectContaining({ type: 'image_url' })]),
                    }),
                ],
            }));
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalled();
        });
        it('falls back to a raw PDF file upload when page rendering fails', async () => {
            receiptPdfMock.extractText.mockResolvedValue({ text: '', meaningfulTextLength: 0, hasMeaningfulText: false });
            receiptPdfMock.renderToPngs.mockRejectedValue(new Error('pdftoppm not installed'));
            mockOpenAiResponse();
            await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');
            expect(mockChatCreate).toHaveBeenCalledWith(expect.objectContaining({
                messages: [
                    expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }),
                    expect.objectContaining({
                        content: expect.arrayContaining([expect.objectContaining({ type: 'file' })]),
                    }),
                ],
            }));
            expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalled();
        });
    });
});
describe('OcrService receipt prompt structure (cacheable prefix)', () => {
    const build = () => {
        const svc = new ocr_service_1.OcrService({ get: () => 'k' }, {}, {}, {}, {});
        return svc;
    };
    const ctx = (todayIso, language) => ({ todayIso, language });
    it('system prompt is identical across requests and carries no per-request data', () => {
        const svc = build();
        const a = svc.buildReceiptSystemPrompt();
        const b = svc.buildReceiptSystemPrompt();
        expect(a).toBe(b);
        expect(a).not.toMatch(/Today's date: \d{4}/);
        expect(a).toContain('canonicalName rules');
    });
    it('user text carries date, language, categories, receipt text and note', () => {
        const svc = build();
        const t = svc.buildReceiptUserText('Food, Fuel', 'text', ctx('2026-10-01', 'pl'), 'my note', 'RECEIPT BODY');
        expect(t).toContain('2026-10-01');
        expect(t).toContain('"pl"');
        expect(t).toContain('Food, Fuel');
        expect(t).toContain('RECEIPT BODY');
        expect(t).toContain('User note about this receipt: "my note"');
    });
});
//# sourceMappingURL=ocr.service.spec.js.map