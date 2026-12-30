import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { createOpenAi } from '../../../common/utils/openai-client';
import { PrismaService } from '../../../database/prisma.service';
import { NO_REASONING, resolveAiModel } from './model-resolver';
import { AI_MODELS } from './ai-models';
import { logCacheUsage } from '../utils/log-cache-usage';
import { RECEIPT_PART_MIME_TYPES } from '../utils/sanitize';
import {
  RECEIPT_RECONCILE_TOLERANCE_PCT,
  betterRead,
  buildCorrectionNote,
  needsReread,
  reconciliationGapPct,
} from '../utils/receipt-reconcile';
import type { ReceiptCheckFinding, ReceiptDuplicateMatch, ReceiptImagePart } from '@budget/shared-types';
import { ReceiptDuplicateService, receiptFingerprint, receiptFingerprintParts } from '../../expenses/receipt-duplicate.service';
import { ReceiptFinalizerService, type ReceiptFinalizeOptions } from './receipt-finalizer.service';
import { ReceiptPdfService } from './receipt-pdf.service';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { RECEIPT_PARTS_INSTRUCTIONS } from '../prompts/receipt-parts.prompt';
import type { ReceiptFuel } from '../utils/receipt-fuel';
import {
  RECEIPT_RESPONSE_FORMAT,
  buildReceiptSystemPrompt,
  buildReceiptUserText,
  stripUrlsFromText,
  todayInTimezone,
  withUserCorrection,
  type OcrContext,
} from '../utils/receipt-prompt.util';
import { validateAndNormalizeReceipt } from '../utils/receipt-normalize.util';

export interface ReceiptItem {
  description: string;
  canonicalName?: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice: number;
  /**
   * The category this line was classified into, when it was. Present even when
   * the receipt produced no money split: knowing which line is beer and which
   * is bread is worth having on its own — it is what gives the line-by-line
   * view its categories, what teaches the product rules on save, and what fills
   * `expense_items.category_id`. Discarding it because the amounts did not
   * reconcile would throw away the answer along with the arithmetic.
   *
   * `null` with a name set means a category the model proposed that does not
   * exist yet — the same convention the split payload uses.
   */
  categoryId?: string | null;
  categoryName?: string | null;
  /**
   * Money off THIS line, printed as a discount row beneath it (Rabat / Opust).
   * `totalPrice` stays the line's own printed (shelf) value; the paid value is
   * `totalPrice − lineDiscount`. Always also inside the receipt `discount`
   * (Σ lineDiscount ≤ discount). See `utils/receipt-discount.ts`.
   */
  lineDiscount?: number;
}

/** One line's classification, applied onto `ReceiptItem` by `finalizeReceipt`. */
export interface ReceiptItemCategory {
  index: number;
  categoryId: string | null;
  categoryName: string;
}

/** A household document that is not a shop receipt; the Telegram bot reads it further. */
export type ReceiptDocumentKind = 'utility_bill' | 'payment_plan';

export interface ParsedReceipt {
  merchantName: string | null;
  merchantAddress: string | null;
  // Structured store address (the point of sale) — used for reliable geocoding.
  // Deliberately excludes the seller company's registered seat / legal name.
  merchantStreet?: string | null;
  merchantCity?: string | null;
  merchantPostalCode?: string | null;
  merchantCountry?: string | null;
  date: string | null;
  time: string | null;
  items: ReceiptItem[];
  subtotal: number | null;
  discount: number | null;
  /** Returnable-packaging deposits (Polish `kaucja`), positive. */
  deposit: number | null;
  tax: number | null;
  total: number;
  currency: string;
  /** 'cash' | 'card' | 'transfer' | 'other' as the receipt prints it; null when it does not say. */
  paymentMethod: string | null;
  /** Masked card the receipt prints ("Visa ****1234"), only with a card payment; null otherwise. */
  paymentCard?: string | null;
  confidence: number;
  /** Litres / price per litre read off a fuel-station line and validated against its value; null otherwise. */
  fuel?: ReceiptFuel | null;
  documentKind?: ReceiptDocumentKind | null;
}

/**
 * What leaves the server. Distinct from the arithmetic type
 * `ReceiptCategorySplit`: here `categoryId` may be `null`, meaning "a category
 * the model proposed that does not exist yet — create it if the user saves".
 */
export interface ReceiptCategorySplitPayload {
  categoryId: string | null;
  categoryName: string;
  amount: number;
  percentage: number;
  itemIndexes: number[];
}

export interface ReceiptExpense {
  amount: number;
  discountAmount: number | null;
  /**
   * See `ParsedReceipt.deposit`. Persisted on the expense (`Expense.depositAmount`)
   * and, when the split reconciles, emitted as its own category group.
   */
  depositAmount: number | null;
  /** How the receipt says it was paid (normalized), prefilled on the expense; null when it does not say. */
  paymentMethod: 'cash' | 'card' | 'transfer' | 'other' | null;
  /** Card label from the printed masked number ("Visa •1234"); only with paymentMethod 'card'. */
  paymentCard: string | null;
  currencyCode: string;
  description: string;
  categoryId: string | null;
  categorySuggestion: string | null;
  merchant: string | null;
  date: string | null;
  confidence: number;
  receiptItems: ReceiptItem[];
  /** Fuel-station receipts only (see `extractReceiptFuel`). Null when absent or not trustworthy. */
  fuel?: ReceiptFuel | null;
  documentKind?: ReceiptDocumentKind | null;
  location: { lat: number; lng: number; name: string } | null;
  /** Lines that cost more than usual for this user in this store. Always present; empty when nothing to report. */
  priceFindings: ReceiptCheckFinding[];
  /** Category groups derived from the receipt's own lines. Always present; empty when there is nothing to split. */
  categorySplits: ReceiptCategorySplitPayload[];
  /** SHA-256 of the scanned file's base64 text; the client hands it back on
   *  create so a later re-upload of the same file is caught before OCR (ABA-603). */
  fingerprint?: string;
  /** Server-signed scan token (ABA-642): present only when the server's own OCR passed
   *  every attestation gate. The client hands it back on the FIRST expense create so the
   *  receipt's lines may contribute to the community price map. Never stored. */
  scanAttestation?: string;
  /** A saved expense this receipt probably duplicates — same file, or same
   *  merchant/amount/currency/date ±1 day. A warning only; null when none. */
  possibleDuplicate?: ReceiptDuplicateMatch | null;
}

export interface CategoryWithName {
  id: string;
  name: string;
}

/** Output budget for a receipt image scan; a 3–4 part long receipt gets more. */
const OCR_MAX_TOKENS = 4096;
const OCR_MAX_TOKENS_LONG = 6144;
/** `image/jpg` is not a registered type; the vision API wants `image/jpeg`. */
function normalizeImageMime(mime?: string): string {
  const m = (mime || 'image/jpeg').toLowerCase();
  return m === 'image/jpg' ? 'image/jpeg' : m;
}

/** A multi-part receipt is 2–4 photos. */
export const RECEIPT_PARTS_MIN = 2;
export const RECEIPT_PARTS_MAX = 4;

// `readReceipt`'s corrective re-read (see its doc comment) is a real, full
// second vision call — the same shape and cost as the first — issued only
// when reconciliation fails. `AiUsageGuard`'s `@TrackAiUsage('ocr', 2.0)`
// fires as a canActivate guard BEFORE this service ever runs, so it can only
// ever record the fixed first-call cost; this constant is what makes the
// re-read visible to admin AI-COGS as its own line, via
// `UsageTrackingService.recordAdditionalUsage` (see docs/tech-debt/
// ocr-reread-cost-not-tracked.md). Deliberately not folded into the 'ocr'
// quota cost — see that method's doc comment.
export const OCR_REREAD_FEATURE_TYPE = 'ocr_reread';
const OCR_REREAD_COST_UNITS = 2.0;

@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly receiptFinalizer: ReceiptFinalizerService,
    private readonly receiptPdf: ReceiptPdfService,
    private readonly subscriptions: UsageTrackingService,
    @Optional() private readonly receiptDuplicates?: ReceiptDuplicateService,
  ) {
    this.openai = createOpenAi(this.configService.get<string>('OPENAI_API_KEY'), 'recognition');
  }

  /**
   * One model reading of a receipt — and a second one when the first does not
   * add up.
   *
   * The model is not reproducible: the same PDF, the same prompt, three scans,
   * three different line totals and two different readings of the same printed
   * discount (see `receipt-reconcile.ts`). Tightening the prompt removed one
   * class of error and left the variance. So rather than requiring the model to
   * be right every time, this asks again exactly when the receipt's own
   * arithmetic says it was wrong, and keeps whichever reading reconciles.
   *
   * The extra call is only ever spent on a scan that was already going to
   * produce no category split, and `betterRead` can only improve on the first
   * reading, never replace it with a worse one.
   *
   * The retry re-issues the IDENTICAL request on purpose: what is wanted is a
   * second independent sample, not a differently-worded question.
   *
   * `userId`/`accountId` are only used to attribute the re-read's real OpenAI
   * cost to the right account for admin AI-COGS (see
   * `OCR_REREAD_FEATURE_TYPE`) — they play no role in the reconciliation
   * logic itself.
   */
  private async readReceipt(
    label: string,
    // Typed loosely because the four call sites build genuinely different
    // request shapes (image content, plain text, file attachment).
    request: any,
    context: OcrContext,
    userId: string,
    accountId: string,
  ): Promise<ParsedReceipt & { suggestedCategory?: string }> {
    const readOnce = async (
      req: any = request,
    ): Promise<ParsedReceipt & { suggestedCategory?: string }> => {
      const response = await this.openai.chat.completions.create({ ...NO_REASONING, ...req });
      logCacheUsage(this.logger, `ocr/${label}`, (response as any).usage);
      const choice = (response as any).choices?.[0];
      const content = choice?.message?.content;
      // Length and finish_reason only: the model's reading IS the receipt (merchant, lines, totals).
      this.logger.log(
        `[${label}] GPT response: ${typeof content === 'string' ? content.length : 0} chars, finish_reason: ${choice?.finish_reason}`,
      );
      if (!content) throw new Error('No response from AI');
      if (choice?.finish_reason === 'length') {
        this.logger.warn(`[${label}] Response was truncated (finish_reason=length), attempting to parse anyway`);
      }
      return validateAndNormalizeReceipt(JSON.parse(content), context, this.logger);
    };

    const first = await readOnce();
    if (!needsReread(first, RECEIPT_RECONCILE_TOLERANCE_PCT)) return first;

    const firstGap = reconciliationGapPct(first);
    this.logger.warn(`[${label}] lines miss the total by ${firstGap?.toFixed(1)}% — re-reading once`);

    // The re-read is CORRECTIVE, not a blind resample.
    //
    // Six readings of one Biedronka receipt produced line sums of 345.16,
    // 294.28, 311.97, 306.05, 385.14 and 416.63 against a true 299.82 — only
    // two reconciled. Resampling the identical question converges far too
    // slowly to be worth a second vision call.
    //
    // What makes correction possible is that the failing readings are not
    // uniformly bad: in the 416.63 reading the model reported `subtotal`
    // 299.82, `discount` 70.34, `deposit` 4.50 and `total` 233.98 — every
    // footer figure exactly right — while its own line items contradicted
    // them. It is the Ilość column that gets misread (a "chust Dada 3x72szt"
    // priced 1 x 10.49 came back as 10 x 10.49), usually because the pack
    // notation printed inside the product NAME is taken for the quantity.
    //
    // So the second pass is handed the arithmetic it failed, and pointed at
    // the column that is actually wrong. `betterRead` still decides which
    // reading survives, so a corrective pass that comes back worse is
    // discarded exactly as a blind one would be.
    const correction = buildCorrectionNote(first, firstGap ?? 0);

    // The second vision call is about to be dispatched and billed by OpenAI
    // regardless of how the response turns out below (parse failure, a worse
    // reading, or a genuine improvement) — record it now, once, so a failed
    // or discarded re-read still shows up as real spend in admin AI-COGS.
    void this.subscriptions.recordAdditionalUsage(
      userId,
      OCR_REREAD_FEATURE_TYPE,
      OCR_REREAD_COST_UNITS,
      accountId,
    );

    let second: ParsedReceipt & { suggestedCategory?: string };
    try {
      second = await readOnce(withUserCorrection(request, correction));
    } catch (error) {
      // A failed re-read must never cost the user the reading already in hand.
      this.logger.warn(`[${label}] re-read failed, keeping the first reading: ${error instanceof SyntaxError ? 'invalid JSON' : error}`);
      return first;
    }

    const chosen = betterRead(first, second);
    this.logger.log(
      `[${label}] corrective re-read gap ${reconciliationGapPct(second)?.toFixed(1)}% vs ${firstGap?.toFixed(1)}% — keeping the ${chosen === second ? 'second' : 'first'} reading`,
    );
    return chosen;
  }

  private async getExpenseCategories(accountId: string): Promise<CategoryWithName[]> {
    return this.prisma.category.findMany({
      where: {
        OR: [{ isSystem: true }, { accountId }],
        type: 'expense',
        isDeleted: false,
        isArchived: false,
      },
    });
  }

  private async getUserOcrPrefs(userId: string): Promise<{ aiModel: string | null; context: OcrContext }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { aiModel: true, language: true, timezone: true },
    });
    return {
      aiModel: user?.aiModel ?? null,
      context: {
        language: user?.language || 'en',
        todayIso: todayInTimezone(user?.timezone),
      },
    };
  }

  async parseReceipt(
    imageBase64: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    imageDataUrl?: string,
    scanOptions: ReceiptFinalizeOptions = {},
  ): Promise<ReceiptExpense> {
    this.logger.log(`[Vision] Image base64 size: ${(imageBase64.length / 1024).toFixed(1)}KB`);
    return this.scanReceiptImages(
      [imageDataUrl || `data:image/jpeg;base64,${imageBase64}`],
      receiptFingerprint(imageBase64),
      userId,
      accountId,
      userPrompt,
      scanOptions,
    );
  }

  /**
   * One long receipt photographed as 2–4 overlapping parts, top to bottom.
   * ONE model call reads all parts (the overlap rule lives in
   * `RECEIPT_PARTS_INSTRUCTIONS`), then the result goes through exactly the
   * single-scan pipeline (`scanReceiptImages`): validation and normalization,
   * corrective re-read, the finalizer (reconciliation, category split, price
   * check, attestation gates) and the duplicate check — with a fingerprint over
   * all parts in order. PDFs cannot be combined with parts.
   */
  async parseReceiptParts(
    parts: ReceiptImagePart[],
    userId: string,
    accountId: string,
    userPrompt?: string,
    scanOptions: ReceiptFinalizeOptions = {},
  ): Promise<ReceiptExpense> {
    if (!Array.isArray(parts) || parts.length < RECEIPT_PARTS_MIN || parts.length > RECEIPT_PARTS_MAX) {
      throw new BadRequestException('parts_count');
    }
    for (const p of parts) {
      if (!p?.imageBase64 || typeof p.imageBase64 !== 'string') {
        throw new BadRequestException('parts_empty');
      }
      if ((p.mimeType ?? '').toLowerCase() === 'application/pdf') {
        throw new BadRequestException('parts_with_pdf');
      }
      const mime = (p.mimeType ?? '').toLowerCase();
      if (mime && !RECEIPT_PART_MIME_TYPES.includes(mime)) throw new BadRequestException('parts_mime');
    }
    // Sizes only — never the bytes.
    this.logger.log(
      `[Vision] ${parts.length} receipt parts, base64 sizes: ${parts.map((p) => `${(p.imageBase64.length / 1024).toFixed(1)}KB`).join(', ')}`,
    );
    return this.scanReceiptImages(
      parts.map((p) => `data:${normalizeImageMime(p.mimeType)};base64,${p.imageBase64}`),
      receiptFingerprintParts(parts.map((p) => p.imageBase64)),
      userId,
      accountId,
      userPrompt,
      scanOptions,
      RECEIPT_PARTS_INSTRUCTIONS,
    );
  }

  /**
   * The image-scan pipeline shared by a single photo and a multi-part receipt:
   * the prompt, one vision call over every image in order (plus the corrective
   * re-read in `readReceipt`), the finalizer, and the duplicate check.
   */
  private async scanReceiptImages(
    imageUrls: string[],
    fingerprint: string,
    userId: string,
    accountId: string,
    userPrompt: string | undefined,
    scanOptions: ReceiptFinalizeOptions,
    extraInstructions?: string,
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    let prompt = buildReceiptUserText(categoryNames, 'image', context, userPrompt);
    if (extraInstructions) prompt += '\n\n' + extraInstructions;

    // OCR needs more tokens than chat — receipts with many items produce large JSON;
    // a receipt long enough to need 3+ photos gets more room.
    const ocrMaxTokens = imageUrls.length >= 3 ? OCR_MAX_TOKENS_LONG : OCR_MAX_TOKENS;

    this.logger.log(`[Vision] Using model: ${aiModel} (forced for OCR), maxTokens: ${ocrMaxTokens}`);

    const normalized = await this.readReceipt('Vision', {
      model: aiModel,
      messages: [
        { role: 'system', content: buildReceiptSystemPrompt() },
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            ...imageUrls.map((url) => ({
              type: 'image_url',
              image_url: {
                url,
                detail: 'high',
              },
            })),
          ],
        },
      ],
      max_completion_tokens: ocrMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    return await this.withDuplicateInfo(
      await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions),
      fingerprint,
      accountId,
    );
  }

  /**
   * Stage 2 of the duplicate warning (ABA-603): after OCR, before any save. The
   * same-file check runs again here too, so a client that skipped the free
   * pre-check (an older app build, the income or re-extract flows) still learns
   * of an exact re-upload. Never throws — a failed check reads as "none".
   */
  private async withDuplicateInfo(receipt: ReceiptExpense, fingerprint: string, accountId: string): Promise<ReceiptExpense> {
    let possibleDuplicate: ReceiptDuplicateMatch | null = null;
    if (this.receiptDuplicates) {
      possibleDuplicate =
        (await this.receiptDuplicates.findByFingerprint(accountId, fingerprint)) ??
        (await this.receiptDuplicates.findLikely(accountId, receipt));
    }
    return { ...receipt, fingerprint, possibleDuplicate };
  }

  async parseReceiptPdf(
    pdfBase64: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    scanOptions: ReceiptFinalizeOptions = {},
    password?: string,
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;

    const ocrMaxTokens = 4096;

    const buffer = Buffer.from(pdfBase64, 'base64');
    const { text: trimmedText, meaningfulTextLength, hasMeaningfulText } = await this.receiptPdf.extractText(buffer, password);

    if (hasMeaningfulText) {
      // Text-based PDF — use cheaper text-only GPT call. NEVER attested (ABA-642 audit
      // HIGH 2): a text layer is whatever its author typed, so it is treated like plain
      // text. Only an image scan or a scanned (rasterised) PDF below may attest.
      return this.parseReceiptText(trimmedText, userId, accountId, userPrompt, { fingerprintSource: pdfBase64, logTag: 'PDF', scanOptions: { ...scanOptions, attest: false } });
    }

    // Scanned PDF — send the full PDF as a file
    this.logger.log(`[PDF] Insufficient meaningful text (${meaningfulTextLength} chars), sending full PDF as file with model: ${aiModel}`);
    return this.parseReceiptFile(pdfBase64, userId, accountId, context, userPrompt, aiModel, ocrMaxTokens, scanOptions, password);
  }

  /**
   * Extracts a receipt from PLAIN TEXT only (a text-layer PDF, or an e-mail body
   * forwarded to the inbound-mail address, ABA-644). The model receives exactly
   * one text message: no `image_url`, no `file` part, so there is nothing the
   * provider could fetch. Any `http(s)://`/`www.` URL inside the text is replaced
   * by a placeholder before it reaches the prompt — an e-mail is attacker-written,
   * and a tracking link is neither needed for extraction nor safe to echo.
   * `fingerprintSource` is the base64 the duplicate fingerprint is taken over
   * (the PDF's own bytes for a PDF; defaults to the text for an e-mail body).
   */
  async parseReceiptText(
    text: string,
    userId: string,
    accountId: string,
    userPrompt?: string,
    options: { fingerprintSource?: string; logTag?: string; scanOptions?: ReceiptFinalizeOptions } = {},
  ): Promise<ReceiptExpense> {
    const { context } = await this.getUserOcrPrefs(userId);
    const aiModel = AI_MODELS.receiptOcr;
    const ocrMaxTokens = 4096;
    const safeText = stripUrlsFromText(text);

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    const prompt = buildReceiptUserText(categoryNames, 'text', context, userPrompt, safeText);

    this.logger.log(`[${options.logTag ?? 'Text'}] Using text-based parsing with model: ${aiModel}, maxTokens: ${ocrMaxTokens}`);

    const normalized = await this.readReceipt(options.logTag ?? 'Text', {
      model: aiModel,
      messages: [
        { role: 'system', content: buildReceiptSystemPrompt() },
        { role: 'user', content: prompt },
      ],
      max_completion_tokens: ocrMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    const fingerprintSource = options.fingerprintSource ?? Buffer.from(text, 'utf8').toString('base64');
    return await this.withDuplicateInfo(
      // ABA-642: plain text (an e-mail body, a text-layer PDF) is attacker-written, so
      // it NEVER earns a scan attestation, whatever the caller asks. The token proves
      // "our OCR read this document", not that it is a genuine receipt — which is only
      // a meaningful claim for pixels (an image / rasterised PDF), not typed text.
      await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, {
        ...(options.scanOptions ?? {}),
        attest: false,
      }),
      receiptFingerprint(fingerprintSource),
      accountId,
    );
  }

  private async parseReceiptFile(
    pdfBase64: string,
    userId: string,
    accountId: string,
    context: OcrContext,
    userPrompt?: string,
    aiModel?: string,
    maxTokens?: number,
    scanOptions: ReceiptFinalizeOptions = {},
    password?: string,
  ): Promise<ReceiptExpense> {
    const resolvedModel = aiModel || AI_MODELS.receiptOcr;
    const resolvedMaxTokens = maxTokens || 4096;
    this.logger.log(`[PDF-File] Using model: ${resolvedModel}, maxTokens: ${resolvedMaxTokens}`);

    const categories = await this.getExpenseCategories(accountId);
    const categoryNames = categories.map((c: CategoryWithName) => c.name).join(', ');
    const prompt = buildReceiptUserText(categoryNames, 'image', context, userPrompt);

    const pdfBuffer = Buffer.from(pdfBase64, 'base64');

    let imageContents: Array<{ type: 'image_url'; image_url: { url: string; detail: 'high' } }>;
    try {
      const pngs = await this.receiptPdf.renderToPngs(pdfBuffer, undefined, undefined, password);
      this.logger.log(`[PDF-File] Rendered ${pngs.length} page(s) to PNG; total size: ${(pngs.reduce((s, b) => s + b.length, 0) / 1024).toFixed(1)}KB`);
      imageContents = pngs.map((png) => ({
        type: 'image_url' as const,
        image_url: {
          url: `data:image/png;base64,${png.toString('base64')}`,
          detail: 'high' as const,
        },
      }));
    } catch (err) {
      this.logger.error(`[PDF-File] pdftoppm rendering failed, falling back to raw PDF file upload: ${err instanceof Error ? err.message : err}`);
      // The provider cannot open a locked file, and it never gets the password. pdftoppm cuts
      // passwords at 32 bytes, so a long one can open the text layer and still fail here; the
      // PDF_PASSWORD_ prefix makes the controller refund the scan.
      if (password) {
        throw new BadRequestException({
          code: 'PDF_PASSWORD_UNSUPPORTED',
          message: 'This locked scan could not be read. Remove the password and upload it again.',
        });
      }
      const normalized = await this.readReceipt('PDF-File-fallback', {
        model: resolvedModel,
        messages: [
          { role: 'system', content: buildReceiptSystemPrompt() },
          {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'file', file: { filename: 'receipt.pdf', file_data: `data:application/pdf;base64,${pdfBase64}` } },
          ],
        },
        ],
        max_completion_tokens: resolvedMaxTokens,
        response_format: RECEIPT_RESPONSE_FORMAT,
      }, context, userId, accountId);
      return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), receiptFingerprint(pdfBase64), accountId);
    }

    const normalized = await this.readReceipt('PDF-File', {
      model: resolvedModel,
      messages: [
        { role: 'system', content: buildReceiptSystemPrompt() },
        {
          role: 'user',
          content: [{ type: 'text', text: prompt }, ...imageContents],
        },
      ],
      max_completion_tokens: resolvedMaxTokens,
      response_format: RECEIPT_RESPONSE_FORMAT,
    }, context, userId, accountId);
    return await this.withDuplicateInfo(await this.receiptFinalizer.finalizeReceipt(normalized, categories, accountId, userId, scanOptions), receiptFingerprint(pdfBase64), accountId);
  }

  async extractTextFromImage(imageBase64: string, userId?: string): Promise<string> {
    let aiModel = AI_MODELS.receiptOcr;
    if (userId) {
      const userPref = await this.prisma.user.findUnique({ where: { id: userId }, select: { aiModel: true } });
      aiModel = resolveAiModel(userPref?.aiModel).model;
    }

    const response = await this.openai.chat.completions.create({
      model: aiModel,
      ...NO_REASONING,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract and return ALL text visible in this image. Return plain text only, preserving the layout as much as possible.',
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
      max_completion_tokens: 1500,
    });
    logCacheUsage(this.logger, 'ocr/extract-text', response.usage);

    return response.choices[0]?.message?.content || '';
  }
}
