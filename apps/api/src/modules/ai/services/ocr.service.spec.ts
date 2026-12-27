import { OcrService, OCR_REREAD_FEATURE_TYPE, ParsedReceipt } from './ocr.service';

const mockChatCreate = jest.fn();
jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    chat: { completions: { create: mockChatCreate } },
  })),
}));

// Base fixture for a parsed receipt returned by the mocked OpenAI call.
// Individual tests override only the fields they care about.
const BASE_PARSED_RECEIPT: ParsedReceipt & { suggestedCategory?: string } = {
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

/**
 * OcrService now owns only prompt construction, the raw OpenAI call — prompts
 * and validation have their own specs under utils/, the price check, category
 * split, and geocoding logic live in ReceiptFinalizerService (see
 * receipt-finalizer.service.spec.ts), and PDF text/page extraction lives in
 * ReceiptPdfService. These tests exercise OcrService in isolation, with both
 * collaborators mocked, to pin the wiring: what gets sent to OpenAI, and
 * that the validated/normalized parse result is handed to the finalizer.
 */
describe('OcrService', () => {
  let service: OcrService;
  let prisma: any;
  let configService: any;
  let receiptFinalizerMock: { finalizeReceipt: jest.Mock };
  let receiptPdfMock: { extractText: jest.Mock; renderToPngs: jest.Mock };
  let subscriptionsMock: { recordAdditionalUsage: jest.Mock };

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
    service = new OcrService(
      configService,
      prisma,
      receiptFinalizerMock as any,
      receiptPdfMock as any,
      subscriptionsMock as any,
    );
    // Silence the real Nest Logger's console output (same convention as
    // anomaly.service.spec.ts) — these tests log [Vision]/[PDF] lines that
    // are not what any assertion here cares about.
    (service as any).logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
  });

  function mockOpenAiResponse(overrides: Partial<ParsedReceipt> = {}) {
    const parsed = { ...BASE_PARSED_RECEIPT, ...overrides };
    mockChatCreate.mockResolvedValue({
      choices: [{ message: { content: JSON.stringify(parsed) }, finish_reason: 'stop' }],
    });
    return parsed;
  }

  describe('parseReceipt', () => {
    it('sends a vision request and hands the normalized parse to the finalizer', async () => {
      mockOpenAiResponse({ merchantName: 'Biedronka' });

      const result = await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');

      expect(mockChatCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-6-luna',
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
        }),
      );
      expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(
        expect.objectContaining({ merchantName: 'Biedronka' }),
        [],
        'acc-1',
        'user-1',
        {},
      );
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
      const withDup = new OcrService(
        configService,
        prisma,
        receiptFinalizerMock as any,
        receiptPdfMock as any,
        subscriptionsMock as any,
        receiptDuplicates as any,
      );
      (withDup as any).logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };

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
      const logger = (service as any).logger;
      const printed = [...logger.log.mock.calls, ...logger.warn.mock.calls, ...logger.error.mock.calls]
        .map((c: unknown[]) => String(c[0]))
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

  /**
   * ocr-reread-cost-not-tracked: the corrective re-read (ABA-442) is a real
   * second OpenAI call that `AiUsageGuard`'s fixed `@TrackAiUsage('ocr', 2.0)`
   * can never see (it runs before this service). Pins that OcrService itself
   * reports the extra cost via `UsageTrackingService.recordAdditionalUsage`
   * exactly when — and only when — a second call is actually issued.
   */
  describe('readReceipt — corrective re-read cost tracking', () => {
    function respondOnceWith(overrides: Partial<ParsedReceipt> = {}) {
      const parsed = { ...BASE_PARSED_RECEIPT, ...overrides };
      mockChatCreate.mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify(parsed) }, finish_reason: 'stop' }],
      });
      return parsed;
    }

    it('does not track ocr_reread when the first reading reconciles', async () => {
      mockOpenAiResponse(); // BASE_PARSED_RECEIPT: items sum 10 === total 10, reconciles

      await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');

      expect(mockChatCreate).toHaveBeenCalledTimes(1);
      expect(subscriptionsMock.recordAdditionalUsage).not.toHaveBeenCalled();
    });

    it('records a distinct ocr_reread usage row when a corrective re-read is issued', async () => {
      // First reading: lines sum to 5 against a printed total of 10 (50% gap, > 5% tolerance).
      respondOnceWith({ items: [{ description: 'Item', totalPrice: 5 }], subtotal: 5, total: 10 });
      // Second (corrective) reading reconciles exactly.
      respondOnceWith({ items: [{ description: 'Item', totalPrice: 10 }], subtotal: 10, total: 10 });

      await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');

      expect(mockChatCreate).toHaveBeenCalledTimes(2);
      expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledTimes(1);
      expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledWith(
        'user-1',
        OCR_REREAD_FEATURE_TYPE,
        2.0,
        'acc-1',
      );
      // betterRead picked the reconciling second reading (subtotal 10, not the first's 5).
      expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(
        expect.objectContaining({ total: 10, subtotal: 10 }),
        [],
        'acc-1',
        'user-1',
        {},
      );
    });

    it('still records the cost when the corrective re-read call itself fails', async () => {
      respondOnceWith({ items: [{ description: 'Item', totalPrice: 5 }], subtotal: 5, total: 10 });
      mockChatCreate.mockRejectedValueOnce(new Error('network blip'));

      await service.parseReceipt('base64imagedata', 'user-1', 'acc-1');

      // The second call was dispatched (and billed by OpenAI) even though it
      // failed on this end — the cost must still be recorded.
      expect(subscriptionsMock.recordAdditionalUsage).toHaveBeenCalledWith(
        'user-1',
        OCR_REREAD_FEATURE_TYPE,
        2.0,
        'acc-1',
      );
      // A failed re-read must never cost the user the reading already in hand
      // (the first reading's subtotal of 5, not a second reading's).
      expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalledWith(
        expect.objectContaining({ total: 10, subtotal: 5 }),
        [],
        'acc-1',
        'user-1',
        {},
      );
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

      await service.parseReceiptText(
        'Paragon 12,50 PLN https://track.example.com/open?id=1 and www.evil.test/x <img src="http://px.test/a.gif">',
        'user-1',
        'acc-1',
      );

      const sent = mockChatCreate.mock.calls[0][0].messages[1].content as string;
      expect(sent).not.toMatch(/https?:\/\//);
      expect(sent).not.toContain('www.evil.test');
      expect(sent).toContain('[link]');
      expect(sent).toContain('12,50 PLN');
    });

    it('fingerprints the text by default, and the supplied source when given', async () => {
      const { createHash } = await import('crypto');
      const sha = (v: string) => createHash('sha256').update(v).digest('hex');
      mockOpenAiResponse();

      const byText = await service.parseReceiptText('hello', 'user-1', 'acc-1');
      const bySource = await service.parseReceiptText('hello', 'user-1', 'acc-1', undefined, { fingerprintSource: 'cGRm' });

      expect(byText.fingerprint).toBe(sha(Buffer.from('hello').toString('base64')));
      expect(bySource.fingerprint).toBe(sha('cGRm'));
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

      expect(mockChatCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            expect.objectContaining({ role: 'system' }),
            { role: 'user', content: expect.any(String) },
          ],
        }),
      );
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
      expect(mockChatCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }),
            expect.objectContaining({
              content: expect.arrayContaining([expect.objectContaining({ type: 'image_url' })]),
            }),
          ],
        }),
      );
      expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalled();
    });

    it('falls back to a raw PDF file upload when page rendering fails', async () => {
      receiptPdfMock.extractText.mockResolvedValue({ text: '', meaningfulTextLength: 0, hasMeaningfulText: false });
      receiptPdfMock.renderToPngs.mockRejectedValue(new Error('pdftoppm not installed'));
      mockOpenAiResponse();

      await service.parseReceiptPdf('cGRmYmFzZTY0', 'user-1', 'acc-1');

      expect(mockChatCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            expect.objectContaining({ role: 'system', content: expect.stringContaining('Return a JSON object') }),
            expect.objectContaining({
              content: expect.arrayContaining([expect.objectContaining({ type: 'file' })]),
            }),
          ],
        }),
      );
      expect(receiptFinalizerMock.finalizeReceipt).toHaveBeenCalled();
    });
  });
});
