import { Injectable, Logger, ForbiddenException, Optional } from '@nestjs/common';
import { Markup } from 'telegraf';
import { randomUUID } from 'crypto';
import { OcrService } from '../../ai/services/ocr.service';
import type { ReceiptExpense } from '../../ai/services/ocr.service';
import { ExpensesService } from '../../expenses/expenses.service';
import { ReceiptDuplicateService, receiptFingerprint } from '../../expenses/receipt-duplicate.service';
import { buildDuplicateLine, describeDuplicate } from '../../../common/bot-i18n/shared-messages';
import { UsageTrackingService } from '../../subscriptions/usage-tracking.service';
import { CategoriesService } from '../../categories/categories.service';
import { ShoppingListService } from '../../shopping-list/shopping-list.service';
import { CacheService } from '../../../common/cache/cache.service';
import { ChatActionRecorderService } from '../../ai/services/chat-action-recorder.service';
import { TelegramLinkService } from '../telegram-link.service';
import { BotContext } from '../types';
import { formatCurrency, escapeHtml } from '../helpers/format-telegram';
import { downloadFile } from '../helpers/download-file';
import { accountFooter } from '../../../common/utils/bot-account';
import { t, buildCategorySplitLine, buildItemListBlock, buildShoppingListReconciliationLine, formatItemPrice } from '../helpers/i18n';
import {
  parseItemEditCommand,
  applyItemEditCommand,
  recomputeSplits,
  seedItemGroups,
  type ItemEditCommand,
  type ItemEditError,
} from '../../../common/utils/receipt-item-edit';
import { createReceiptExpense, reconcileReceiptShoppingList, recordReceiptUndoable } from '../../../common/bot-receipt-save';
import { buildPriceCheckLine } from '../../../common/bot-receipt-price-check';
import {
  BotReceiptFuelService,
  awaitingFuelOdometerKey,
  buildFuelOfferButton,
  buildFuelOfferText,
  buildFuelSavedText,
  fuelOfferParams,
} from '../../../common/bot-receipt-fuel';
import { BotReceiptUtilityService, utilityReadingInput, type BillTwin, type PlanOffer } from '../../../common/bot-receipt-utility';
import type { UpsertUtilityReadingDto } from '../../utilities/dto';
import { AccountMoveHandler } from './account-move.handler';
import type { ReceiptFuel } from '../../ai/utils/receipt-fuel';
import type { ReceiptImagePart, UtilityDocumentReading } from '@budget/shared-types';
import {
  MAX_BOT_PART_BYTES,
  OCR_COST_PER_PART,
  canBePart,
  sniffReceiptMime,
  continueReceiptWithPart,
  partRefusalMessage,
  pendingPointerKey,
  withReceiptLock, receiptFields, livePendingReceiptId } from '../../../common/bot-receipt-parts';

// `ctx.answerCbQuery` throws if Telegram considers the callback query expired
// (15s window). When called from a `catch` block, an unhandled rethrow would
// bubble out of the polling loop and silently kill the bot.
async function safeAnswerCb(ctx: BotContext, text?: string): Promise<void> {
  try {
    await ctx.answerCbQuery(text);
  } catch {
    // Expired query: nothing to tell the user.
  }
}

// Pending receipt data + the date-edit cursor live in Redis (mirroring the
// WhatsApp bot's `wa:receipt:*`/`wa:awaiting_date:*` keys), not module-level
// Maps — an in-memory Map is wiped on every deploy restart, silently
// orphaning any user mid-scan. Redis TTL replaces the old manual LRU sweep.
const PENDING_RECEIPT_TTL_SEC = 1800;
const AWAITING_DATE_TTL_SEC = 600;
const AWAITING_ITEM_EDIT_TTL_SEC = 600;
const pendingReceiptKey = (receiptId: string) => `telegram:receipt:${receiptId}`;
// A scan held back by the same-file duplicate warning (ABA-603), kept so
// "Scan anyway" needs no re-upload.
const PENDING_SCAN_TTL_SEC = 1800;
/** Rows shown in the schedule message; Telegram cuts a message at 4096 characters. */
const MAX_PLAN_LINES = 24;
const pendingScanKey = (scanId: string) => `telegram:dupscan:${scanId}`;

interface PendingScanData {
  userId: string;
  accountId: string;
  /** Shown on the card and the saved message (ABA-812); copied from the bot state at scan time. */
  accountName?: string;
  multiAccount?: boolean;
  base64: string;
  mimeType: string;
  caption?: string;
  language?: string;
}
// A photo held back by the "continuation or new receipt?" question (long receipt
// in several photos), so either answer needs no re-upload.
const questionScanKey = (tmpId: string) => `telegram:scan:${tmpId}`;
// Held while one action owns a pending receipt (a continuation's model call, a
// save, a cancel) so none of them overwrites another's result.
const receiptBusyKey = (receiptId: string) => `telegram:receipt-busy:${receiptId}`;

/**
 * The size Telegram offers that can become a PART of a long receipt: the largest
 * one within the part cap (Telegram downscales — the bot never resizes
 * server-side). A size with no `file_size` is taken as fitting; null when none
 * fits. A plain single photo does not use this: it scans from the largest size.
 */
function pickPartPhotoSize<T extends { file_size?: number }>(sizes: T[]): T | null {
  for (let i = sizes.length - 1; i >= 0; i--) {
    const size = sizes[i].file_size;
    if (size === undefined || size <= MAX_BOT_PART_BYTES) return sizes[i];
  }
  return null;
}

const awaitingDateKey = (telegramUserId: string) => `telegram:awaiting_date:${telegramUserId}`;
const awaitingItemEditKey = (telegramUserId: string) =>
  `telegram:awaiting_item_edit:${telegramUserId}`;
// The third typed-input mode: the odometer for "Add to fuel log" (ABA-830).
const awaitingFuelKey = (telegramUserId: string) => awaitingFuelOdometerKey('telegram', telegramUserId);

interface PendingReceiptData {
  userId: string;
  accountId: string;
  /** Shown on the card and the saved message (ABA-812); copied from the bot state at scan time. */
  accountName?: string;
  multiAccount?: boolean;
  amount: number;
  currencyCode: string;
  description: string;
  merchant?: string;
  location?: { lat: number; lng: number; name?: string } | null;
  categorySplits?: ReceiptExpense['categorySplits'];
  categoryId: string | null;
  date: string | null;
  discountAmount: number | null;
  depositAmount: number | null;
  /** Printed payment method and card label from the scan (prefilled, never guessed). */
  paymentMethod?: 'cash' | 'card' | 'transfer' | 'other' | null;
  paymentCard?: string | null;
  items: Array<{
    description: string;
    /** Category the scan classified this line into; survives even when the
     * receipt produced no money split. */
    categoryId?: string | null;
    /** Set when the user steps into item-edit mode (`seedItemGroups`): the split's
     * own name, which is the only handle on a category the scan merely PROPOSED.
     * Redis-only — never read by the confirm path. */
    categoryName?: string | null;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
    /** Money off this line (ABA-986); saved with the expense. */
    lineDiscount?: number;
  }>;
  /** Image parts, top to bottom; part 1 is the scanned file (also a PDF). The
   * one copy of the image — part 1 is not stored a second time. */
  parts: ReceiptImagePart[];
  /** Legacy (written before `parts` existed); read only as part 1's fallback. */
  receiptImageBase64?: string;
  receiptMimeType: string;
  receiptFingerprint?: string;
  /** The scan's caption, handed to the re-read of all parts. */
  caption?: string;
  /** Where the confirm card is, so a continuation can replace it in place. */
  cardChatId?: number | string;
  cardMessageId?: number;
  /** Server-signed scan token (ABA-642), handed back on create; never edited. */
  scanAttestation?: string;
  /** A bank or user-entered row this receipt may be folded into on save (ABA-744). */
  mergeCandidate?: { id: string; what: string };
  /** Litres / price per litre of a fuel receipt (ABA-826); offers "Add to fuel log" after save. */
  fuel?: ReceiptFuel | null;
  /** Consumption read from a utility bill, saved with the expense. */
  utility?: UpsertUtilityReadingDto | null;
  /** The expense that already records this bill; asked about before a second one is created. */
  billTwin?: BillTwin | null;
  /** Due date of a bill still to be paid: the card offers to schedule it instead of recording an expense. */
  billDue?: string | null;
  language?: string;
}

@Injectable()
export class PhotoHandler {
  private readonly logger = new Logger(PhotoHandler.name);

  constructor(
    private readonly ocrService: OcrService,
    private readonly expensesService: ExpensesService,
    private readonly subscriptionsService: UsageTrackingService,
    private readonly categoriesService: CategoriesService,
    private readonly shoppingListService: ShoppingListService,
    private readonly cache: CacheService,
    private readonly chatActionRecorder: ChatActionRecorderService,
    private readonly linkService: TelegramLinkService,
    @Optional() private readonly receiptDuplicates?: ReceiptDuplicateService,
    @Optional() private readonly fuelLog?: BotReceiptFuelService,
    @Optional() private readonly accountMove?: AccountMoveHandler,
    @Optional() private readonly utility?: BotReceiptUtilityService,
  ) {}

  async handlePhoto(ctx: BotContext): Promise<void> {
    try {
      if (!ctx.userState) {
        await ctx.reply(t('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
        return;
      }

      if (ctx.userState.accountRole === 'viewer') {
        await ctx.reply(t('viewerRestricted', ctx.userState.language));
        return;
      }

      if (!ctx.message || !('photo' in ctx.message) || !ctx.message.photo?.length) {
        await ctx.reply('Could not process the photo. Please try again.');
        return;
      }

      await ctx.sendChatAction('typing');

      const caption = ('caption' in ctx.message) ? ctx.message.caption : undefined;
      const sizes = ctx.message.photo;

      // A receipt confirmation with room for another part is pending for this
      // user in this chat: the photo may be its next part, so ask instead of
      // scanning (no timers). Only a size within the part cap can be parked.
      const pendingId = await livePendingReceiptId(this.cache, this.pointerKey(ctx), pendingReceiptKey, ctx.userState.userId);
      const partSize = pendingId ? pickPartPhotoSize(sizes) : null;
      // Otherwise the highest resolution, exactly as a single photo always scanned.
      const photo = partSize ?? sizes[sizes.length - 1];
      this.logger.log(`[Photo] file_id: ${photo.file_id}, file_size: ${photo.file_size || 'unknown'}, ${photo.width}x${photo.height}`);

      const fileLink = await ctx.telegram.getFileLink(photo.file_id);
      // Never log fileLink.href: Telegram puts the bot token in the file URL.

      const buffer = await downloadFile(fileLink.href);
      this.logger.log(`[Photo] Downloaded ${(buffer.length / 1024).toFixed(1)}KB`);

      const base64 = buffer.toString('base64');
      const scan = this.scanFromState(ctx, base64, 'image/jpeg', caption || undefined);

      if (pendingId && partSize && canBePart(base64, scan.mimeType)) {
        await this.askContinuation(ctx, pendingId, scan);
        return;
      }
      // No pending receipt, or this photo could never be a part: a new receipt.
      await this.scanOrWarn(ctx, scan);
    } catch (error) {
      this.logger.error(`Error processing photo: ${error}`, error instanceof Error ? error.stack : undefined);
      await ctx.reply(t('receiptScanFailed', ctx.userState?.language));
    }
  }

  async handleDocument(ctx: BotContext): Promise<void> {
    try {
      if (!ctx.userState) {
        await ctx.reply(t('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
        return;
      }

      if (ctx.userState.accountRole === 'viewer') {
        await ctx.reply(t('viewerRestricted', ctx.userState.language));
        return;
      }

      if (!ctx.message || !('document' in ctx.message) || !ctx.message.document) {
        return;
      }

      const { mime_type, file_id } = ctx.message.document;

      // Only process images and PDFs
      if (!mime_type?.startsWith('image/') && mime_type !== 'application/pdf') {
        return;
      }

      await ctx.sendChatAction('typing');

      const fileLink = await ctx.telegram.getFileLink(file_id);
      // Never log fileLink.href: Telegram puts the bot token in the file URL.
      this.logger.log(`[Document] mime: ${mime_type}`);

      const buffer = await downloadFile(fileLink.href);
      this.logger.log(`[Document] Downloaded ${(buffer.length / 1024).toFixed(1)}KB`);

      const base64 = buffer.toString('base64');
      const mimeType = sniffReceiptMime(buffer) ?? mime_type;

      const caption = ('caption' in ctx.message) ? ctx.message.caption : undefined;
      await this.scanOrWarn(ctx, this.scanFromState(ctx, base64, mimeType, caption || undefined));
    } catch (error) {
      this.logger.error(`Error processing document: ${error}`, error instanceof Error ? error.stack : undefined);
      await ctx.reply('❌ Could not scan the document. Please try again.');
    }
  }

  private scanFromState(ctx: BotContext, base64: string, mimeType: string, caption?: string): PendingScanData {
    const state = ctx.userState!;
    return {
      userId: state.userId,
      accountId: state.accountId,
      accountName: state.accountName,
      multiAccount: state.multiAccount,
      base64,
      mimeType,
      caption,
      language: state.language,
    };
  }

  /**
   * Stage 1 of the duplicate warning (ABA-603): before any AI request is spent,
   * ask whether this exact file was already scanned and saved. On a match the
   * scan is parked in Redis and the user chooses; otherwise it runs straight on.
   */
  private async scanOrWarn(ctx: BotContext, scan: PendingScanData): Promise<void> {
    const state = ctx.userState!;
    const base64 = scan.base64;
    const duplicate =
      (await this.receiptDuplicates?.findByFingerprint(state.accountId, receiptFingerprint(base64))) ?? null;
    if (!duplicate) {
      await this.runScan(ctx, scan);
      return;
    }
    const scanId = randomUUID().slice(0, 8);
    await this.cache.set<PendingScanData>(pendingScanKey(scanId), scan, PENDING_SCAN_TTL_SEC);
    const lang = state.language;
    await ctx.reply(escapeHtml(t('receiptDuplicateExact', lang, { what: describeDuplicate(duplicate) })), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback(t('scanAnyway', lang), `receipt_rescan:${scanId}`)],
        [Markup.button.callback(t('cancel', lang), `receipt_rescan_x:${scanId}`)],
      ]),
    });
  }

  async handleRescanCallback(ctx: BotContext, scanId: string): Promise<void> {
    const scan = await this.cache.get<PendingScanData>(pendingScanKey(scanId));
    if (!scan) {
      await safeAnswerCb(ctx, t('scanRequestExpired', ctx.userState?.language));
      return;
    }
    await this.cache.del(pendingScanKey(scanId));
    await safeAnswerCb(ctx);
    try {
      await ctx.sendChatAction('typing');
      await this.runScan(ctx, scan);
    } catch (error) {
      this.logger.error(`Error re-scanning receipt: ${error}`, error instanceof Error ? error.stack : undefined);
      await ctx.reply(t('receiptScanFailed', scan.language));
    }
  }

  async handleRescanCancelCallback(ctx: BotContext, scanId: string): Promise<void> {
    await this.cache.del(pendingScanKey(scanId));
    await safeAnswerCb(ctx);
    await ctx.editMessageText(t('receiptCancelled', ctx.userState?.language));
  }

  /** OCR + preview, shared by photos, documents and "Scan anyway". */
  private async runScan(ctx: BotContext, scan: PendingScanData): Promise<void> {
    const lang = scan.language;
    // Track AI usage for OCR (2.0)
    try {
      await this.subscriptionsService.trackAiUsage(scan.userId, 'ocr', OCR_COST_PER_PART, scan.accountId);
    } catch (e) {
      if (e instanceof ForbiddenException) {
        await ctx.reply(t('aiLimitReached', lang));
        return;
      }
      throw e;
    }

    const receipt =
      scan.mimeType === 'application/pdf'
        ? await this.ocrService.parseReceiptPdf(scan.base64, scan.userId, scan.accountId, scan.caption)
        : await this.ocrService.parseReceipt(scan.base64, scan.userId, scan.accountId, scan.caption);

    // A utility bill or a payment schedule is read a second time, for what a receipt does not have.
    const doc = receipt.documentKind && this.utility ? await this.utility.read(scan) : null;
    if (doc && (await this.offerPlan(ctx, scan, receipt, doc))) return;
    const utility = doc ? utilityReadingInput(doc, receipt) : null;
    const billTwin =
      receipt.documentKind === 'utility_bill' && this.utility
        ? await this.utility.findTwin(scan, {
            merchant: receipt.merchant,
            provider: doc?.bill?.provider,
            amount: receipt.amount,
            currencyCode: receipt.currencyCode,
            date: receipt.date,
            dueDate: doc?.bill?.dueDate,
            periodEnd: doc?.periodEnd,
          })
        : null;
    const due = doc?.type === 'bill' ? doc.bill?.dueDate : null;
    const billDue = due && (await this.utility!.isUpcoming(scan.userId, due)) ? due : null;
    const documentLine =
      this.documentLine(receipt, utility, lang) + (billDue ? `\n${t('billDue', lang, { date: billDue })}\n` : '');

    const receiptId = randomUUID().slice(0, 8);
    const data: PendingReceiptData = {
      userId: scan.userId,
      accountId: scan.accountId,
      accountName: scan.accountName,
      multiAccount: scan.multiAccount,
      ...receiptFields(receipt),
      utility,
      billTwin,
      billDue,
      receiptMimeType: scan.mimeType,
      parts: [{ imageBase64: scan.base64, mimeType: scan.mimeType }],
      caption: scan.caption,
      language: lang,
    };
    await this.cache.set<PendingReceiptData>(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);

    const sent = await ctx.reply(this.buildCardSummary(receipt, lang) + documentLine + this.accountLine(data), this.cardMarkup(receiptId, lang, billDue));

    // Where the card is, so a continuation can replace it, and the pointer that
    // makes this user's next photo in this chat ask "continuation?". Only an
    // image the parts reader accepts, within the part cap, can be part 1 — never a PDF.
    const messageId = (sent as { message_id?: number } | undefined)?.message_id;
    if (messageId !== undefined) {
      data.cardChatId = ctx.chat?.id;
      data.cardMessageId = messageId;
      await this.cache.set<PendingReceiptData>(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);
    }
    if (canBePart(scan.base64, scan.mimeType)) {
      await this.cache.set(this.pointerKey(ctx), receiptId, PENDING_RECEIPT_TTL_SEC);
    }
  }

  /** The card's line about a utility bill or a schedule; empty for an ordinary receipt. */
  private documentLine(receipt: ReceiptExpense, utility: UpsertUtilityReadingDto | null, lang: string | undefined): string {
    if (utility) return `\n${t('utilityFound', lang, this.utilityParams(utility, lang))}\n`;
    if (!receipt.documentKind || !this.utility) return '';
    return `\n${t(receipt.documentKind === 'payment_plan' ? 'planNotRead' : 'utilityNotRead', lang)}\n`;
  }

  private utilityParams(utility: UpsertUtilityReadingDto, lang: string | undefined): Record<string, string> {
    const units: Record<string, string> = { kwh: 'kWh', m3: 'm³', gj: 'GJ' };
    const period = utility.periodStart && utility.periodEnd ? ` (${utility.periodStart} – ${utility.periodEnd})` : '';
    return { kind: t(`utilityKind_${utility.kind}`, lang), consumption: `${utility.consumption} ${units[utility.unit]}`, period };
  }

  /** A supplier's table of payments: offers a payment plan instead of the receipt card. False when it is not one. */
  private async offerPlan(ctx: BotContext, scan: PendingScanData, receipt: ReceiptExpense, doc: UtilityDocumentReading): Promise<boolean> {
    const created = await this.utility!.createPlanOffer({ userId: scan.userId, accountId: scan.accountId }, doc, {
      name: receipt.merchant || t('planDefaultName', scan.language),
      currencyCode: receipt.currencyCode,
    });
    if (!created) return false;
    const lang = scan.language;
    await ctx.reply(this.planSummary(created.offer, lang) + this.accountLine(scan), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback(t('planCreate', lang), `plan_add:${created.offerId}`)],
        [Markup.button.callback(t('cancel', lang), `plan_skip:${created.offerId}`)],
      ]),
    });
    return true;
  }

  private planSummary(offer: PlanOffer, lang: string | undefined): string {
    const money = (v: number) => formatCurrency(v, offer.currencyCode);
    const total = offer.payments.reduce((sum, p) => sum + Math.round(p.amount * 100), 0) / 100;
    const paid = offer.payments.filter((p) => p.paid).length;
    const shown = offer.payments.slice(0, MAX_PLAN_LINES);
    const rest = offer.payments.length - shown.length;
    return [
      t('planFound', lang, { name: escapeHtml(offer.name) }),
      '',
      ...shown.map((p) => `${p.paid ? '✅' : '▫️'} ${p.dueDate} — ${money(p.amount)}`),
      ...(rest > 0 ? [`… +${rest}`] : []),
      '',
      t('planTotal', lang, { count: String(offer.payments.length), total: money(total) }),
      ...(paid > 0 ? [t('planPastPaid', lang)] : []),
      '',
    ].join('\n');
  }

  async handlePlanAddCallback(ctx: BotContext, offerId: string): Promise<void> {
    await safeAnswerCb(ctx);
    if (!this.utility || !ctx.userState) return;
    const lang = ctx.userState.language;
    const result = await this.utility.createPlan(offerId, ctx.userState.userId);
    switch (result.status) {
      case 'not_owner':
        return;
      case 'expired':
        await ctx.reply(t('scanRequestExpired', lang));
        return;
      case 'viewer':
        await ctx.reply(t('viewerRestricted', lang));
        return;
      case 'failed':
        await ctx.reply(t('planFailed', lang));
        return;
      case 'created': {
        const text = [t('planCreated', lang, { name: escapeHtml(result.offer.name) }), ...(result.repeats ? [t('planRepeats', lang)] : [])].join('\n\n');
        await ctx.editMessageText(text, { parse_mode: 'HTML' }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
      }
    }
  }

  async handlePlanSkipCallback(ctx: BotContext, offerId: string): Promise<void> {
    await safeAnswerCb(ctx);
    if (!this.utility || !ctx.userState) return;
    if (!(await this.utility.dropPlanOffer(offerId, ctx.userState.userId))) return;
    await ctx.editMessageText(t('receiptCancelled', ctx.userState.language)).catch(() => undefined);
  }

  /** Which account the receipt goes to, under the card and the saved message (ABA-812). */
  private accountLine(data: Pick<PendingReceiptData, 'accountName' | 'multiAccount' | 'language'>): string {
    return accountFooter(
      t,
      data.language,
      { name: data.accountName ?? '', multiAccount: !!data.multiAccount },
      escapeHtml,
    );
  }

  private cardMarkup(receiptId: string, lang: string | undefined, billDue?: string | null) {
    return {
      parse_mode: 'HTML' as const,
      ...Markup.inlineKeyboard([
        ...(billDue ? [[Markup.button.callback(t('billSchedule', lang), `bill_plan:${receiptId}`)]] : []),
        [Markup.button.callback(t(billDue ? 'billPaid' : 'addExpense', lang), `receipt_add:${receiptId}`)],
        [
          Markup.button.callback(t('editItems', lang), `receipt_items:${receiptId}`),
          Markup.button.callback(t('changeDate', lang), `receipt_date:${receiptId}`),
        ],
        [Markup.button.callback(t('cancel', lang), `receipt_cancel:${receiptId}`)],
      ]),
    };
  }

  private buildCardSummary(receipt: ReceiptExpense, lang: string | undefined): string {
    let summary = `${t('receiptScanned', lang)}\n\n`;
    summary += `<b>Amount:</b> ${formatCurrency(receipt.amount, receipt.currencyCode)}\n`;
    if (receipt.discountAmount) {
      summary += `<b>Discount:</b> ${formatCurrency(receipt.discountAmount, receipt.currencyCode)}\n`;
    }
    if (receipt.merchant) {
      summary += `<b>Merchant:</b> ${escapeHtml(receipt.merchant)}\n`;
    }
    if (receipt.description) {
      summary += `<b>Description:</b> ${escapeHtml(receipt.description)}\n`;
    }
    if (receipt.categorySuggestion) {
      summary += `<b>Category:</b> ${escapeHtml(receipt.categorySuggestion)}\n`;
    }
    if (receipt.date) {
      summary += `<b>Date:</b> ${receipt.date}\n`;
    }
    if (receipt.receiptItems && receipt.receiptItems.length > 0 && receipt.receiptItems.length <= 10) {
      summary += `\n<b>Items:</b>\n`;
      for (const item of receipt.receiptItems) {
        const qty = item.quantity && item.quantity > 1 ? `${item.quantity}× ` : '';
        summary += `  • ${qty}${escapeHtml(item.description)} — ${escapeHtml(formatItemPrice(item, (v) => formatCurrency(v, receipt.currencyCode), lang))}\n`;
      }
    } else if (receipt.receiptItems && receipt.receiptItems.length > 10) {
      summary += `\n<i>${receipt.receiptItems.length} items found</i>\n`;
    }
    const priceCheckLine = buildPriceCheckLine(receipt, t, lang);
    if (priceCheckLine) {
      summary += `\n${priceCheckLine}\n`;
    }
    const categorySplitLine = buildCategorySplitLine(receipt.categorySplits ?? [], receipt.currencyCode, lang);
    if (categorySplitLine) {
      summary += `\n${escapeHtml(categorySplitLine)}\n`;
    }
    // Stage 2 (ABA-603): the same receipt in a different file, found by what it says.
    const duplicateLine = buildDuplicateLine(t, receipt.possibleDuplicate, lang);
    if (duplicateLine) {
      summary += `\n${escapeHtml(duplicateLine)}\n`;
    }
    return summary;
  }

  // ── Long receipt in several photos ─────────────────────────────────────────

  /** Pointer to this user's pending receipt in this chat (private chat id = user id). */
  private pointerKey(ctx: BotContext): string {
    const fromId = String(ctx.from!.id);
    return pendingPointerKey('telegram', String(ctx.chat?.id ?? fromId), fromId);
  }

  /**
   * Parks the photo and asks "continuation or new receipt?". A photo that comes
   * while an earlier question is unanswered (an album arrives as separate
   * updates) gets its own question and its own parked copy; continuations join
   * the receipt in the order they are answered.
   */
  private async askContinuation(ctx: BotContext, receiptId: string, scan: PendingScanData): Promise<void> {
    const tmpId = randomUUID().slice(0, 8);
    await this.cache.set<PendingScanData>(questionScanKey(tmpId), scan, PENDING_RECEIPT_TTL_SEC);
    const lang = scan.language;
    await ctx.reply(t('receiptContinuationQuestion', lang), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback(t('receiptContinuationYes', lang), `receipt_part:${receiptId}:${tmpId}`)],
        [Markup.button.callback(t('receiptContinuationNo', lang), `receipt_new:${tmpId}`)],
      ]),
    });
  }

  /** The parked photo, only for the user who sent it (in a group anyone can tap). Not consumed. */
  private async peekQuestionScan(ctx: BotContext, tmpId: string): Promise<PendingScanData | null> {
    const scan = await this.cache.get<PendingScanData>(questionScanKey(tmpId));
    if (!scan) {
      await safeAnswerCb(ctx, t('scanRequestExpired', ctx.userState?.language));
      return null;
    }
    if (!ctx.userState || ctx.userState.userId !== scan.userId) {
      await safeAnswerCb(ctx);
      return null;
    }
    return scan;
  }

  /**
   * Runs `work` holding the receipt's busy lock; answers "please wait" and runs
   * nothing when another action holds it. Returns false when refused.
   * `setIfAbsent` is false on a Redis outage too — refusing is the safe side.
   */
  private async withReceiptLock(
    ctx: BotContext,
    receiptId: string,
    lang: string | undefined,
    work: () => Promise<void>,
  ): Promise<boolean> {
    const ran = await withReceiptLock(this.cache, receiptBusyKey(receiptId), work);
    if (!ran) await safeAnswerCb(ctx, t('receiptBusy', lang));
    return ran;
  }

  /** "New receipt": the parked photo is scanned alone, exactly like a fresh photo. */
  async handleNewReceiptCallback(ctx: BotContext, tmpId: string): Promise<void> {
    const scan = await this.peekQuestionScan(ctx, tmpId);
    if (!scan) return;
    await this.cache.del(questionScanKey(tmpId));
    await safeAnswerCb(ctx);
    try {
      await ctx.sendChatAction('typing');
      await this.scanOrWarn(ctx, scan);
    } catch (error) {
      this.logger.error(`Error scanning new receipt: ${error}`, error instanceof Error ? error.stack : undefined);
      await ctx.reply(t('receiptScanFailed', scan.language));
    }
  }

  /**
   * "Continuation": the parked photo becomes the receipt's next part, and ONE
   * model call re-reads all parts; the result replaces the pending receipt
   * (items, totals, fingerprint, attestation) and its card. Billed like the API
   * at 2.0 per part: the added part costs one more 2.0, refunded whenever the
   * part is refused (full, too large, receipt gone, rejected by the reader).
   *
   * The whole continuation holds the receipt's busy lock: a second continuation,
   * a save or a cancel tapped meanwhile is told to wait, so nothing overwrites
   * another action's result. The receipt is re-read before every write anyway
   * (it may also expire), and nothing is written to a receipt that is gone.
   */
  async handlePartCallback(ctx: BotContext, receiptId: string, tmpId: string): Promise<void> {
    const scan = await this.peekQuestionScan(ctx, tmpId);
    if (!scan) return;
    const lang = scan.language;
    await this.withReceiptLock(ctx, receiptId, lang, async () => {
      try {
        await this.continueReceipt(ctx, receiptId, tmpId, scan);
      } catch (error) {
        this.logger.error(`Error reading receipt parts: ${error}`, error instanceof Error ? error.stack : undefined);
        await ctx.reply(t('receiptScanFailed', lang));
      }
    });
  }

  private async continueReceipt(ctx: BotContext, receiptId: string, tmpId: string, scan: PendingScanData): Promise<void> {
    const lang = scan.language;
    const result = await continueReceiptWithPart<PendingReceiptData>(
      { cache: this.cache, subscriptions: this.subscriptionsService, ocr: this.ocrService },
      {
        receiptKey: pendingReceiptKey(receiptId),
        part: { imageBase64: scan.base64, mimeType: scan.mimeType },
        userId: scan.userId,
        accountId: scan.accountId,
        ttlSec: PENDING_RECEIPT_TTL_SEC,
        // Charged: the photo is now consumed.
        onCharged: async () => {
          await this.cache.del(questionScanKey(tmpId));
          await safeAnswerCb(ctx);
          // The tap must visibly do something: the question loses its buttons at once,
          // and the read below can take up to a minute.
          await ctx.editMessageText(t('receiptPartsReading', lang)).catch(() => undefined);
        },
        onAppended: async () => {
          // The window for the next part runs from this part on.
          await this.cache.set(this.pointerKey(ctx), receiptId, PENDING_RECEIPT_TTL_SEC);
          await ctx.sendChatAction('typing');
        },
        apply: (current, receipt) => ({ ...current, ...receiptFields(receipt) }),
      },
    );

    if (result.status === 'limit') {
      // The parked photo stays: "New receipt" or a later retry can still use it.
      await safeAnswerCb(ctx);
      await ctx.reply(t('aiLimitReached', lang));
      return;
    }
    if (result.status === 'refused') {
      const { key, params } = partRefusalMessage(result.reason);
      await ctx.reply(t(key, lang, params));
      return;
    }
    // Saved, cancelled or expired meanwhile: the card is no longer ours to touch.
    if (result.status === 'superseded') return;

    // The card is replaced, so a correction typed against the old lines or an
    // armed date prompt must not apply to the new ones.
    const telegramUserId = String(ctx.from!.id);
    await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingDateKey(telegramUserId));

    await this.replaceCard(ctx, receiptId, result.data, this.buildCardSummary(result.receipt, result.data.language) + this.accountLine(result.data));
    // The "reading…" note in place of the question has done its job.
    await ctx.deleteMessage().catch(() => undefined);
  }

  /**
   * Posts the updated card at the bottom of the chat and deletes the old one. Not
   * an in-place edit: the old card sits above the continuation question and the
   * photo, so an edit there looked to the user like nothing happened.
   */
  private async replaceCard(ctx: BotContext, receiptId: string, data: PendingReceiptData, summary: string): Promise<void> {
    const markup = this.cardMarkup(receiptId, data.language, data.billDue);
    if (data.cardChatId !== undefined && data.cardMessageId !== undefined) {
      await ctx.telegram.deleteMessage(data.cardChatId, data.cardMessageId).catch((e) => {
        this.logger.warn(`old receipt card delete failed: ${e}`);
      });
    }
    const sent = await ctx.reply(summary, markup);
    const messageId = (sent as { message_id?: number } | undefined)?.message_id;
    if (messageId !== undefined) {
      await this.cache.set<PendingReceiptData>(
        pendingReceiptKey(receiptId),
        { ...data, cardChatId: ctx.chat?.id, cardMessageId: messageId },
        PENDING_RECEIPT_TTL_SEC,
      );
    }
  }

  /** Ends the "continuation?" window when this receipt is saved or cancelled. */
  private async clearPointer(ctx: BotContext, receiptId: string): Promise<void> {
    if (!ctx.from) return;
    const key = this.pointerKey(ctx);
    if ((await this.cache.get<string>(key)) === receiptId) await this.cache.del(key);
  }

  /** Save, under the receipt's busy lock: never mid-way through a continuation's read. */
  async handleReceiptAddCallback(ctx: BotContext, receiptId: string, mode?: 'merge' | 'keep'): Promise<void> {
    await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, () =>
      this.saveReceipt(ctx, receiptId, mode),
    );
  }

  /** "Schedule the payment": an unpaid bill becomes a planned payment, not an expense. */
  async handleBillPlanCallback(ctx: BotContext, receiptId: string, anyway = false): Promise<void> {
    await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
      await safeAnswerCb(ctx);
      const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
      if (!data?.billDue || !this.utility) {
        await ctx.reply(t('scanRequestExpired', ctx.userState?.language));
        return;
      }
      if (data.userId !== ctx.userState?.userId) return;
      const lang = data.language;
      if (data.billTwin && !anyway) {
        await this.askBillTwin(ctx, receiptId, data, t('billScheduleAnyway', lang), `bill_plan_new:${receiptId}`);
        return;
      }
      const result = await this.utility.scheduleBill(data, {
        name: data.merchant || data.description,
        amount: data.amount,
        currencyCode: data.currencyCode,
        dueDate: data.billDue,
        categoryId: data.categoryId,
        reading: data.utility ?? null,
        file: data.parts[0],
      });
      if (result === 'viewer' || result === 'failed') {
        await ctx.reply(t(result === 'viewer' ? 'viewerRestricted' : 'planFailed', lang));
        return;
      }
      await this.finishReceipt(ctx, receiptId);
      const what = `${data.merchant || data.description}, ${formatCurrency(data.amount, data.currencyCode)}`;
      const text = escapeHtml(t(result === 'planned' ? 'billAlreadyPlanned' : 'billScheduled', lang, { what, date: data.billDue }));
      await ctx.editMessageText(text, { parse_mode: 'HTML' }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
    });
  }

  /** "You already have this bill": put the consumption there, go on with `other`, or cancel. */
  private async askBillTwin(ctx: BotContext, receiptId: string, data: PendingReceiptData, other: string, otherData: string): Promise<void> {
    await ctx.reply(escapeHtml(t('billTwinQuestion', data.language, { what: data.billTwin!.what })), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        ...(data.utility ? [[Markup.button.callback(t('billTwinAttach', data.language), `receipt_bill:${receiptId}`)]] : []),
        [Markup.button.callback(other, otherData)],
        [Markup.button.callback(t('cancel', data.language), `receipt_cancel:${receiptId}`)],
      ]),
    });
  }

  /** The receipt is dealt with: forget it and leave the modes that edit it. */
  private async finishReceipt(ctx: BotContext, receiptId: string): Promise<void> {
    await this.cache.del(pendingReceiptKey(receiptId));
    await this.clearPointer(ctx, receiptId);
    await this.cache.del(awaitingItemEditKey(String(ctx.from!.id)), awaitingDateKey(String(ctx.from!.id)));
  }

  /** "Add the consumption to it": the bill goes on the expense that already records it. */
  async handleBillAttachCallback(ctx: BotContext, receiptId: string): Promise<void> {
    await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
      await safeAnswerCb(ctx);
      const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
      if (!data?.billTwin || !data.utility || !this.utility) {
        await ctx.reply(t('scanRequestExpired', ctx.userState?.language));
        return;
      }
      if (data.userId !== ctx.userState?.userId) return;
      const lang = data.language;
      const result = await this.utility.attachToExpense(data, data.billTwin.id, data.utility, data.parts[0]);
      if (result !== 'saved') {
        await ctx.reply(t(result === 'viewer' ? 'viewerRestricted' : 'billTwinFailed', lang));
        return;
      }
      await this.finishReceipt(ctx, receiptId);
      const text = escapeHtml(
        `${t('billTwinSaved', lang, { what: data.billTwin.what })}\n${t('utilitySaved', lang, this.utilityParams(data.utility, lang))}`,
      );
      await ctx.editMessageText(text, { parse_mode: 'HTML' }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
    });
  }

  private async saveReceipt(ctx: BotContext, receiptId: string, mode?: 'merge' | 'keep'): Promise<void> {
    const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
    if (!data) {
      await safeAnswerCb(ctx, 'Receipt data expired. Please resend the photo.');
      return;
    }

    // This bill is already an expense. With a consumption to add it goes there and no second expense is
    // made; without one a mergeable row is still better folded in, by the question below.
    if (data.billTwin && !mode && (data.utility || !data.mergeCandidate)) {
      await safeAnswerCb(ctx);
      await this.askBillTwin(ctx, receiptId, data, t('receiptKeepBoth', data.language), `receipt_keep:${receiptId}`);
      return;
    }

    // A matching expense the user entered or the bank captured: ask before
    // saving whether to fold it into this receipt (ABA-744).
    if (data.mergeCandidate && !mode) {
      await safeAnswerCb(ctx);
      await ctx.reply(escapeHtml(t('receiptMergeQuestion', data.language, { what: data.mergeCandidate.what })), {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback(t('receiptMergeYes', data.language), `receipt_merge:${receiptId}`)],
          [Markup.button.callback(t('receiptKeepBoth', data.language), `receipt_keep:${receiptId}`)],
          [Markup.button.callback(t('cancel', data.language), `receipt_cancel:${receiptId}`)],
        ]),
      });
      return;
    }

    // Acknowledge the callback immediately; if Telegram says the query is too
    // old, we still want to create the expense the user explicitly confirmed.
    await safeAnswerCb(ctx, 'Creating expense...');

    try {
      const { expense } = await createReceiptExpense({ categoriesService: this.categoriesService, expensesService: this.expensesService }, data, mode);

      await this.cache.del(pendingReceiptKey(receiptId));
      await this.clearPointer(ctx, receiptId);
      // Leave item-edit and date-edit modes, or the user's next chat message would
      // be swallowed by a correction parser instead of reaching the AI.
      await this.cache.del(
        awaitingItemEditKey(String(ctx.from!.id)),
        awaitingDateKey(String(ctx.from!.id)),
        awaitingFuelKey(String(ctx.from!.id)),
      );

      // Auto-check-off matching shopping-list items (ABA bot-receipt-shopping-list-reconciliation).
      // Awaited so its count can ride the SAME confirmation message, but its own
      // failure must never be reported as an expense-creation failure — the
      // expense was already created successfully by this point.
      const checkedLabels = await reconcileReceiptShoppingList(this.shoppingListService, this.logger, data.accountId, data.items);
      const shoppingLine = buildShoppingListReconciliationLine(checkedLabels, data.language);
      const utilitySaved =
        expense && data.utility && this.utility ? await this.utility.saveReading(data.accountId, expense.id, data.utility) : null;
      const confirmationText =
        `✅ Expense created: <b>${formatCurrency(data.amount, data.currencyCode)}</b> — ${escapeHtml(data.description)}` +
        (shoppingLine ? `\n${escapeHtml(shoppingLine)}` : '') +
        (utilitySaved === null
          ? ''
          : `\n${t(utilitySaved ? 'utilitySaved' : 'utilityNotSaved', data.language, this.utilityParams(data.utility!, data.language))}`) +
        (mode === 'merge' && data.mergeCandidate
          ? `\n${escapeHtml(t('receiptMergedNote', data.language, { what: data.mergeCandidate.what }))}`
          : '') +
        this.accountLine(data);

      try {
        await ctx.editMessageText(confirmationText, { parse_mode: 'HTML' });
      } catch (e) {
        // editMessageText can fail (message too old, deleted, etc.) — expense
        // is already created, fall back to a plain reply.
        this.logger.warn(`editMessageText failed after expense create: ${e}`);
        try {
          await ctx.reply(confirmationText, { parse_mode: 'HTML' });
        } catch {
          // The expense is saved; only the confirmation is lost.
        }
      }

      // Makes this write undoable via chat's "undo" (ABA-599). Uses data.userId/accountId
      // (how this handler resolves the user), not ctx.userState, which may be stale here.
      if (expense) {
        const telegramUserId = String(ctx.from!.id);
        recordReceiptUndoable(this.chatActionRecorder, this.logger, data, expense, ctx.userState?.conversationId, (id) =>
          this.linkService.updateConversationId(telegramUserId, id),
        );
      }

      if (expense) await this.offerFuelLog(ctx, data, expense.id);
      if (expense) {
        await this.accountMove?.offer(
          ctx,
          { userId: data.userId, accountId: data.accountId, expenseId: expense.id, merchant: data.merchant, description: data.description },
          data.language,
        );
      }
    } catch (error) {
      this.logger.error(`Error creating receipt expense: ${error}`);
      await safeAnswerCb(ctx, 'Failed to create expense.');
    }
  }

  // ── "Add to fuel log" after a fuel receipt (ABA-830, common/bot-receipt-fuel.ts) ──

  /** A saved fuel receipt with a resolvable vehicle gets the button; otherwise nothing is shown. */
  private async offerFuelLog(ctx: BotContext, data: PendingReceiptData, expenseId: string): Promise<void> {
    if (!this.fuelLog || !data.fuel) return;
    try {
      const created = await this.fuelLog.createOffer('telegram', {
        userId: data.userId,
        accountId: data.accountId,
        expenseId,
        fuel: data.fuel,
        currencyCode: data.currencyCode,
      });
      if (!created) return;
      const lang = data.language;
      await ctx.reply(buildFuelOfferText(created.offer, t, lang, escapeHtml), {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback(buildFuelOfferButton(created.offer, t, lang), `fuel_log:${created.offerId}`)],
          [Markup.button.callback(t('fuelLogSkip', lang), `fuel_skip:${created.offerId}`)],
        ]),
      });
    } catch (e) {
      // The expense is saved; a missing offer must never read as a failed save.
      this.logger.warn(`fuel-log offer failed: ${e}`);
    }
  }

  /** "⛽ Add to fuel log": arms the odometer prompt (and leaves the other typed-input modes). */
  async handleFuelLogCallback(ctx: BotContext, offerId: string): Promise<void> {
    const lang = ctx.userState?.language;
    if (!this.fuelLog || !ctx.userState || !ctx.from) {
      await safeAnswerCb(ctx);
      return;
    }
    const telegramUserId = String(ctx.from.id);
    const result = await this.fuelLog.arm('telegram', telegramUserId, offerId, ctx.userState.userId, [
      awaitingItemEditKey(telegramUserId),
      awaitingDateKey(telegramUserId),
    ]);
    await safeAnswerCb(ctx);
    if (result.status === 'not_owner') return;
    if (result.status === 'expired') {
      await ctx.reply(t('fuelLogExpired', lang));
      return;
    }
    if (result.status === 'viewer') {
      await ctx.reply(t('viewerRestricted', lang));
      return;
    }
    await ctx.reply(t('fuelLogAskOdometer', lang, fuelOfferParams(result.offer, escapeHtml)), {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([[Markup.button.callback(t('fuelLogSkip', lang), `fuel_skip:${offerId}`)]]),
    });
  }

  async handleFuelSkipCallback(ctx: BotContext, offerId: string): Promise<void> {
    await safeAnswerCb(ctx);
    if (!this.fuelLog || !ctx.userState || !ctx.from) return;
    const skipped = await this.fuelLog.skip('telegram', String(ctx.from.id), offerId, ctx.userState.userId);
    if (!skipped) return;
    await ctx.editMessageText(t('fuelLogSkipped', ctx.userState.language)).catch(() => undefined);
  }

  /**
   * Consumes the typed odometer reading. Returns false when the prompt is not
   * armed (or the message has no digit — the user moved on), so the bot's text
   * router passes the message on to the AI chat.
   */
  async handleFuelOdometerInput(ctx: BotContext): Promise<boolean> {
    if (!this.fuelLog || !ctx.from) return false;
    const text = ctx.message && 'text' in ctx.message ? ctx.message.text?.trim() : '';
    if (!text) return false;
    const lang = ctx.userState?.language;
    const result = await this.fuelLog.consumeOdometer('telegram', String(ctx.from.id), text);
    switch (result.status) {
      case 'idle':
        return false;
      case 'invalid':
        await ctx.reply(t('fuelLogInvalidOdometer', lang));
        return true;
      case 'viewer':
        await ctx.reply(t('viewerRestricted', lang));
        return true;
      case 'failed':
        await ctx.reply(t('fuelLogFailed', lang));
        return true;
      case 'saved':
        await ctx.reply(buildFuelSavedText(result.offer, result.odometerKm, t, lang, escapeHtml), { parse_mode: 'HTML' });
        return true;
    }
  }

  async handleDateCallback(ctx: BotContext, receiptId: string): Promise<void> {
    try {
      const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
      if (!data) {
        await ctx.answerCbQuery('Expired');
        return;
      }

      const telegramUserId = String(ctx.from!.id);
      // The typed-input modes are mutually exclusive.
      await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingFuelKey(telegramUserId));
      await this.cache.set(awaitingDateKey(telegramUserId), receiptId, AWAITING_DATE_TTL_SEC);
      await ctx.answerCbQuery('');
      await ctx.reply(t('sendDate', data.language), { parse_mode: 'HTML' });
    } catch (error) {
      this.logger.error(`Error in date callback: ${error}`);
    }
  }

  async handleDateInput(ctx: BotContext): Promise<boolean> {
    const telegramUserId = String(ctx.from!.id);
    const receiptId = await this.cache.get<string>(awaitingDateKey(telegramUserId));
    if (!receiptId) return false;

    const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
    if (!data) {
      await this.cache.del(awaitingDateKey(telegramUserId));
      return false;
    }

    const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text?.trim() : '';
    if (!text) return false;

    // Parse DD.MM.YYYY
    const match = text.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
    if (!match) {
      await ctx.reply(t('invalidDate', data.language));
      return true;
    }

    const [, day, month, year] = match;
    const dateStr = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) {
      await ctx.reply(t('invalidDate', data.language));
      return true;
    }

    // Written onto a fresh read under the receipt's busy lock: a continuation
    // re-reading the parts meanwhile would otherwise be overwritten by a stale copy.
    const box: { data?: PendingReceiptData } = {};
    const ran = await withReceiptLock(this.cache, receiptBusyKey(receiptId), async () => {
      const fresh = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
      if (!fresh) return;
      fresh.date = dateStr;
      await this.cache.set<PendingReceiptData>(pendingReceiptKey(receiptId), fresh, PENDING_RECEIPT_TTL_SEC);
      box.data = fresh;
    });
    if (!ran) {
      await ctx.reply(t('receiptBusy', data.language));
      return true;
    }
    await this.cache.del(awaitingDateKey(telegramUserId));
    if (!box.data) return false;
    const updated = box.data;

    // Re-show the receipt summary with updated date and action buttons
    const lang = updated.language;
    const formattedDate = `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`;
    let summary = `${t('dateUpdated', lang, { date: formattedDate })}\n\n`;
    summary += `<b>Amount:</b> ${formatCurrency(updated.amount, updated.currencyCode)}\n`;
    if (updated.discountAmount) {
      summary += `<b>Discount:</b> ${formatCurrency(updated.discountAmount, updated.currencyCode)}\n`;
    }
    if (updated.description) {
      summary += `<b>Description:</b> ${escapeHtml(updated.description)}\n`;
    }
    summary += `<b>Date:</b> ${formattedDate}\n`;

    await ctx.reply(summary, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback(t('addExpense', lang), `receipt_add:${receiptId}`)],
        [Markup.button.callback(t('cancel', lang), `receipt_cancel:${receiptId}`)],
      ]),
    });
    return true;
  }

  /**
   * Step into line-item edit mode. Corrections are typed rather than tapped: a
   * receipt has twenty to forty lines and WhatsApp caps interactive messages at 3
   * buttons / 10 rows, so one typed grammar is the only shape that works on all
   * three bots (see common/utils/receipt-item-edit.ts).
   */
  async handleItemsCallback(ctx: BotContext, receiptId: string): Promise<void> {
    try {
      // Under the receipt's busy lock: this read-modify-write must not overwrite a
      // continuation's result (and drop a paid part) with a stale copy.
      await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
        const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
        if (!data) {
          await safeAnswerCb(ctx, 'Expired');
          return;
        }

        const telegramUserId = String(ctx.from!.id);
        // The two typed-input modes are mutually exclusive — leaving a date prompt
        // armed would make the next message ambiguous.
        await this.cache.del(awaitingDateKey(telegramUserId), awaitingFuelKey(telegramUserId));
        await this.cache.set(awaitingItemEditKey(telegramUserId), receiptId, AWAITING_ITEM_EDIT_TTL_SEC);
        await safeAnswerCb(ctx, '');

        // Land the split's item -> category mapping on the items once, so deleting a
        // line cannot shift it (the split carries positions, not per-item ids).
        data.items = seedItemGroups(data.items, data.categorySplits ?? []);
        await this.cache.set<PendingReceiptData>(
          pendingReceiptKey(receiptId),
          data,
          PENDING_RECEIPT_TTL_SEC,
        );

        await ctx.reply(t('itemEditHint', data.language), { parse_mode: 'HTML' });
        await this.sendItemEditView(ctx, receiptId, data);
      });
    } catch (error) {
      this.logger.error(`Error in items callback: ${error}`);
    }
  }

  /**
   * Consumes one typed correction. Returns false when this user is not editing a
   * receipt, so the bot's text router can pass the message on to the AI chat.
   */
  async handleItemEditInput(ctx: BotContext): Promise<boolean> {
    const telegramUserId = String(ctx.from!.id);
    const receiptId = await this.cache.get<string>(awaitingItemEditKey(telegramUserId));
    if (!receiptId) return false;

    const data = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
    if (!data) {
      await this.cache.del(awaitingItemEditKey(telegramUserId));
      return false;
    }

    const text = ctx.message && 'text' in ctx.message ? ctx.message.text?.trim() : '';
    if (!text) return false;

    const command = parseItemEditCommand(text);
    if (!command) {
      await ctx.reply(`${t('itemEditInvalid', data.language)}\n\n${t('itemEditHint', data.language)}`, {
        parse_mode: 'HTML',
      });
      return true;
    }

    // Applied to a fresh read under the receipt's busy lock, so a continuation's
    // parts and totals are never overwritten by a stale copy.
    let consumed = true;
    const ran = await withReceiptLock(this.cache, receiptBusyKey(receiptId), async () => {
      // The mode may have ended meanwhile (a continuation replaced the card).
      const fresh = await this.cache.get<PendingReceiptData>(pendingReceiptKey(receiptId));
      if (!fresh || (await this.cache.get<string>(awaitingItemEditKey(telegramUserId))) !== receiptId) {
        consumed = false;
        return;
      }
      const data = fresh;
      const outcome = applyItemEditCommand(data.items, data.amount, command);
      if (!outcome.ok) {
        await ctx.reply(this.itemEditErrorText(outcome.error, command, data.language), {
          parse_mode: 'HTML',
        });
        return;
      }

      data.items = outcome.items;
      data.amount = outcome.total;
      data.categorySplits = recomputeSplits({
        items: outcome.items,
        total: outcome.total,
        discount: data.discountAmount,
        deposit: data.depositAmount,
        existing: data.categorySplits ?? [],
      });
      await this.cache.set<PendingReceiptData>(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);

      await this.sendItemEditView(ctx, receiptId, data, t('itemsUpdated', data.language));
    });
    if (!ran) await ctx.reply(t('receiptBusy', data.language));
    return consumed;
  }

  /** The numbered list plus the confirm/cancel keyboard, re-sent after every edit. */
  private async sendItemEditView(
    ctx: BotContext,
    receiptId: string,
    data: PendingReceiptData,
    header?: string,
  ): Promise<void> {
    const lang = data.language;
    // Item descriptions come from OCR and can contain `&` or `<`, which would
    // break parse_mode HTML — escaped exactly as the split line already is.
    const block = escapeHtml(buildItemListBlock(data.items, data.currencyCode, data.amount, lang));
    const splitLine = buildCategorySplitLine(data.categorySplits ?? [], data.currencyCode, lang);
    const body = [header, block, splitLine ? escapeHtml(splitLine) : '']
      .filter(Boolean)
      .join('\n\n');

    await ctx.reply(body, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback(t('addExpense', lang), `receipt_add:${receiptId}`)],
        [Markup.button.callback(t('cancel', lang), `receipt_cancel:${receiptId}`)],
      ]),
    });
  }

  private itemEditErrorText(
    error: ItemEditError,
    command: ItemEditCommand,
    lang: string | undefined,
  ): string {
    if (error === 'no_such_line') {
      const index = 'index' in command ? command.index : undefined;
      return t('itemEditNoSuchLine', lang, { index: String(index ?? '') });
    }
    if (error === 'invalid_amount') return t('itemEditInvalidAmount', lang);
    return t('itemEditEmptyDescription', lang);
  }

  /** Cancel, under the receipt's busy lock: a continuation's read cannot bring the card back. */
  async handleReceiptCancelCallback(ctx: BotContext, receiptId: string): Promise<void> {
    await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
      const telegramUserId = String(ctx.from!.id);
      await this.cache.del(pendingReceiptKey(receiptId));
      await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingDateKey(telegramUserId), awaitingFuelKey(telegramUserId));
      await this.clearPointer(ctx, receiptId);
      await ctx.answerCbQuery('Cancelled.');
      await ctx.editMessageText(t('receiptCancelled', ctx.userState?.language));
    });
  }
}
