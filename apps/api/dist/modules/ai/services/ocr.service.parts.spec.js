"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const ocr_service_1 = require("./ocr.service");
const receipt_duplicate_service_1 = require("../../expenses/receipt-duplicate.service");
const receipt_parts_prompt_1 = require("../prompts/receipt-parts.prompt");
const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
        chat: { completions: { create: mockChatCreate } },
    })),
}));
const PARSED = {
    merchantName: 'Biedronka',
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
    currency: 'PLN',
    paymentMethod: 'card',
    confidence: 0.9,
};
const part = (b64, mimeType = 'image/jpeg') => ({ imageBase64: b64, mimeType });
describe('OcrService.parseReceiptParts', () => {
    let service;
    let finalizer;
    let receiptDuplicates;
    beforeEach(() => {
        mockChatCreate.mockReset();
        mockChatCreate.mockResolvedValue({
            choices: [{ message: { content: JSON.stringify(PARSED) }, finish_reason: 'stop' }],
        });
        const prisma = {
            category: { findMany: jest.fn().mockResolvedValue([]) },
            user: { findUnique: jest.fn().mockResolvedValue({ aiModel: null, language: 'en', timezone: 'UTC' }) },
        };
        finalizer = {
            finalizeReceipt: jest.fn().mockResolvedValue({ receiptItems: [], categorySplits: [], priceFindings: [] }),
        };
        receiptDuplicates = {
            findByFingerprint: jest.fn().mockResolvedValue(null),
            findLikely: jest.fn().mockResolvedValue(null),
        };
        service = new ocr_service_1.OcrService({ get: jest.fn().mockReturnValue('sk-test') }, prisma, finalizer, {}, { recordAdditionalUsage: jest.fn().mockResolvedValue(undefined) }, receiptDuplicates);
        service.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    });
    it('sends one model call with N image parts in order after the text prompt', async () => {
        await service.parseReceiptParts([part('AAA'), part('BBB', 'image/png'), part('CCC')], 'user-1', 'acc-1');
        expect(mockChatCreate).toHaveBeenCalledTimes(1);
        const req = mockChatCreate.mock.calls[0][0];
        expect(req.model).toBe('gpt-4.1');
        expect(req.messages[0]).toEqual(expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }));
        const content = req.messages[1].content;
        expect(content.map((c) => c.type)).toEqual(['text', 'image_url', 'image_url', 'image_url']);
        expect(content.slice(1).map((c) => c.image_url.url)).toEqual([
            'data:image/jpeg;base64,AAA',
            'data:image/png;base64,BBB',
            'data:image/jpeg;base64,CCC',
        ]);
        expect(content.slice(1).every((c) => c.image_url.detail === 'high')).toBe(true);
        expect(req.max_tokens).toBe(6144);
    });
    it('normalizes image/jpg to image/jpeg in the data URL', async () => {
        await service.parseReceiptParts([part('AAA', 'image/jpg'), part('BBB')], 'user-1', 'acc-1');
        const urls = mockChatCreate.mock.calls[0][0].messages[1].content.slice(1).map((c) => c.image_url.url);
        expect(urls[0]).toBe('data:image/jpeg;base64,AAA');
    });
    it('keeps the single-scan token budget for two parts', async () => {
        await service.parseReceiptParts([part('AAA'), part('BBB')], 'user-1', 'acc-1');
        expect(mockChatCreate.mock.calls[0][0].max_tokens).toBe(4096);
    });
    it('prompt contains the overlap and repeated-item instructions', async () => {
        await service.parseReceiptParts([part('AAA'), part('BBB')], 'user-1', 'acc-1', 'lunch');
        const req = mockChatCreate.mock.calls[0][0];
        const text = req.messages[1].content[0].text;
        expect(text).toContain(receipt_parts_prompt_1.RECEIPT_PARTS_INSTRUCTIONS);
        expect(text).toContain('keep genuinely repeated items');
        expect(text).toContain('Available expense categories');
        expect(text).toContain('User note about this receipt: "lunch"');
        expect(req.messages[0].content).not.toContain(receipt_parts_prompt_1.RECEIPT_PARTS_INSTRUCTIONS);
    });
    it('runs the shared finalizer and the duplicate check with the parts fingerprint', async () => {
        const result = await service.parseReceiptParts([part('AAA'), part('BBB')], 'user-1', 'acc-1', undefined, {
            attest: true,
        });
        expect(finalizer.finalizeReceipt).toHaveBeenCalledWith(expect.objectContaining({ merchantName: 'Biedronka' }), [], 'acc-1', 'user-1', { attest: true });
        const fp = (0, receipt_duplicate_service_1.receiptFingerprintParts)(['AAA', 'BBB']);
        expect(result.fingerprint).toBe(fp);
        expect(receiptDuplicates.findByFingerprint).toHaveBeenCalledWith('acc-1', fp);
        expect(receiptDuplicates.findLikely).toHaveBeenCalled();
    });
    it('fingerprint covers all parts in order; reordering changes it; one part equals receiptFingerprint', () => {
        const ab = (0, receipt_duplicate_service_1.receiptFingerprintParts)(['AAA', 'BBB']);
        expect(ab).toMatch(/^[0-9a-f]{64}$/);
        expect((0, receipt_duplicate_service_1.receiptFingerprintParts)(['BBB', 'AAA'])).not.toBe(ab);
        expect((0, receipt_duplicate_service_1.receiptFingerprintParts)(['AAA', 'BBB', 'CCC'])).not.toBe(ab);
        expect((0, receipt_duplicate_service_1.receiptFingerprintParts)(['AAA'])).toBe((0, receipt_duplicate_service_1.receiptFingerprint)('AAA'));
    });
    it('passes caller scan options through; never forces attest (unreconciled result carries no scanAttestation)', async () => {
        mockChatCreate.mockResolvedValue({
            choices: [{ message: { content: JSON.stringify({ ...PARSED, subtotal: 50, total: 50 }) }, finish_reason: 'stop' }],
        });
        const result = await service.parseReceiptParts([part('AAA'), part('BBB')], 'user-1', 'acc-1');
        expect(finalizer.finalizeReceipt).toHaveBeenCalledWith(expect.anything(), [], 'acc-1', 'user-1', {});
        expect(result.scanAttestation).toBeUndefined();
    });
    it('rejects with stable codes: parts_count, parts_empty, parts_with_pdf, parts_mime', async () => {
        const msg = (p) => service.parseReceiptParts(p, 'u', 'a').catch((e) => (e instanceof common_1.BadRequestException ? e.message : 'other'));
        expect(await msg([part('A')])).toBe('parts_count');
        expect(await msg([part('A'), part('B'), part('C'), part('D'), part('E')])).toBe('parts_count');
        expect(await msg([part('A'), part('')])).toBe('parts_empty');
        expect(await msg([part('A'), part('B', 'application/pdf')])).toBe('parts_with_pdf');
        expect(await msg([part('A'), part('B', 'image/tiff')])).toBe('parts_mime');
        expect(mockChatCreate).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=ocr.service.parts.spec.js.map