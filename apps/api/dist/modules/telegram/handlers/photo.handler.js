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
var PhotoHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PhotoHandler = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const crypto_1 = require("crypto");
const ocr_service_1 = require("../../ai/services/ocr.service");
const expenses_service_1 = require("../../expenses/expenses.service");
const receipt_duplicate_service_1 = require("../../expenses/receipt-duplicate.service");
const shared_messages_1 = require("../../../common/bot-i18n/shared-messages");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const categories_service_1 = require("../../categories/categories.service");
const shopping_list_service_1 = require("../../shopping-list/shopping-list.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const chat_action_recorder_service_1 = require("../../ai/services/chat-action-recorder.service");
const telegram_link_service_1 = require("../telegram-link.service");
const format_telegram_1 = require("../helpers/format-telegram");
const download_file_1 = require("../helpers/download-file");
const bot_account_1 = require("../../../common/utils/bot-account");
const i18n_1 = require("../helpers/i18n");
const receipt_item_edit_1 = require("../../../common/utils/receipt-item-edit");
const receipt_split_items_1 = require("../../ai/utils/receipt-split-items");
const bot_receipt_price_check_1 = require("../../../common/bot-receipt-price-check");
const bot_receipt_fuel_1 = require("../../../common/bot-receipt-fuel");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const bot_receipt_parts_1 = require("../../../common/bot-receipt-parts");
async function safeAnswerCb(ctx, text) {
    try {
        await ctx.answerCbQuery(text);
    }
    catch { }
}
const PENDING_RECEIPT_TTL_SEC = 1800;
const AWAITING_DATE_TTL_SEC = 600;
const AWAITING_ITEM_EDIT_TTL_SEC = 600;
const pendingReceiptKey = (receiptId) => `telegram:receipt:${receiptId}`;
const PENDING_SCAN_TTL_SEC = 1800;
const pendingScanKey = (scanId) => `telegram:dupscan:${scanId}`;
const questionScanKey = (tmpId) => `telegram:scan:${tmpId}`;
const receiptBusyKey = (receiptId) => `telegram:receipt-busy:${receiptId}`;
function pickPartPhotoSize(sizes) {
    for (let i = sizes.length - 1; i >= 0; i--) {
        const size = sizes[i].file_size;
        if (size === undefined || size <= bot_receipt_parts_1.MAX_BOT_PART_BYTES)
            return sizes[i];
    }
    return null;
}
const awaitingDateKey = (telegramUserId) => `telegram:awaiting_date:${telegramUserId}`;
const awaitingItemEditKey = (telegramUserId) => `telegram:awaiting_item_edit:${telegramUserId}`;
const awaitingFuelKey = (telegramUserId) => (0, bot_receipt_fuel_1.awaitingFuelOdometerKey)('telegram', telegramUserId);
let PhotoHandler = PhotoHandler_1 = class PhotoHandler {
    constructor(ocrService, expensesService, subscriptionsService, categoriesService, shoppingListService, cache, chatActionRecorder, linkService, receiptDuplicates, fuelLog) {
        this.ocrService = ocrService;
        this.expensesService = expensesService;
        this.subscriptionsService = subscriptionsService;
        this.categoriesService = categoriesService;
        this.shoppingListService = shoppingListService;
        this.cache = cache;
        this.chatActionRecorder = chatActionRecorder;
        this.linkService = linkService;
        this.receiptDuplicates = receiptDuplicates;
        this.fuelLog = fuelLog;
        this.logger = new common_1.Logger(PhotoHandler_1.name);
    }
    async handlePhoto(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            if (ctx.userState.accountRole === 'viewer') {
                await ctx.reply((0, i18n_1.t)('viewerRestricted', ctx.userState.language));
                return;
            }
            if (!ctx.message || !('photo' in ctx.message) || !ctx.message.photo?.length) {
                await ctx.reply('Could not process the photo. Please try again.');
                return;
            }
            await ctx.sendChatAction('typing');
            const caption = ('caption' in ctx.message) ? ctx.message.caption : undefined;
            const sizes = ctx.message.photo;
            const pendingId = await this.livePendingReceiptId(ctx, ctx.userState.userId);
            const partSize = pendingId ? pickPartPhotoSize(sizes) : null;
            const photo = partSize ?? sizes[sizes.length - 1];
            this.logger.log(`[Photo] file_id: ${photo.file_id}, file_size: ${photo.file_size || 'unknown'}, ${photo.width}x${photo.height}`);
            const fileLink = await ctx.telegram.getFileLink(photo.file_id);
            const buffer = await (0, download_file_1.downloadFile)(fileLink.href);
            this.logger.log(`[Photo] Downloaded ${(buffer.length / 1024).toFixed(1)}KB`);
            const base64 = buffer.toString('base64');
            const scan = this.scanFromState(ctx, base64, 'image/jpeg', caption || undefined);
            if (pendingId && partSize && (0, bot_receipt_parts_1.canBePart)(base64, scan.mimeType)) {
                await this.askContinuation(ctx, pendingId, scan);
                return;
            }
            await this.scanOrWarn(ctx, scan);
        }
        catch (error) {
            this.logger.error(`Error processing photo: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply((0, i18n_1.t)('receiptScanFailed', ctx.userState?.language));
        }
    }
    async handleDocument(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply((0, i18n_1.t)('linkFirst', ctx.from?.language_code), { parse_mode: 'HTML' });
                return;
            }
            if (ctx.userState.accountRole === 'viewer') {
                await ctx.reply((0, i18n_1.t)('viewerRestricted', ctx.userState.language));
                return;
            }
            if (!ctx.message || !('document' in ctx.message) || !ctx.message.document) {
                return;
            }
            const { mime_type, file_id } = ctx.message.document;
            if (!mime_type?.startsWith('image/') && mime_type !== 'application/pdf') {
                return;
            }
            await ctx.sendChatAction('typing');
            const fileLink = await ctx.telegram.getFileLink(file_id);
            this.logger.log(`[Document] mime: ${mime_type}`);
            const buffer = await (0, download_file_1.downloadFile)(fileLink.href);
            this.logger.log(`[Document] Downloaded ${(buffer.length / 1024).toFixed(1)}KB`);
            const base64 = buffer.toString('base64');
            const caption = ('caption' in ctx.message) ? ctx.message.caption : undefined;
            await this.scanOrWarn(ctx, this.scanFromState(ctx, base64, mime_type || 'application/pdf', caption || undefined));
        }
        catch (error) {
            this.logger.error(`Error processing document: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply('❌ Could not scan the document. Please try again.');
        }
    }
    scanFromState(ctx, base64, mimeType, caption) {
        const state = ctx.userState;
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
    async scanOrWarn(ctx, scan) {
        const state = ctx.userState;
        const base64 = scan.base64;
        const duplicate = (await this.receiptDuplicates?.findByFingerprint(state.accountId, (0, receipt_duplicate_service_1.receiptFingerprint)(base64))) ?? null;
        if (!duplicate) {
            await this.runScan(ctx, scan);
            return;
        }
        const scanId = (0, crypto_1.randomUUID)().slice(0, 8);
        await this.cache.set(pendingScanKey(scanId), scan, PENDING_SCAN_TTL_SEC);
        const lang = state.language;
        await ctx.reply((0, format_telegram_1.escapeHtml)((0, i18n_1.t)('receiptDuplicateExact', lang, { what: (0, shared_messages_1.describeDuplicate)(duplicate) })), {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('scanAnyway', lang), `receipt_rescan:${scanId}`)],
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', lang), `receipt_rescan_x:${scanId}`)],
            ]),
        });
    }
    async handleRescanCallback(ctx, scanId) {
        const scan = await this.cache.get(pendingScanKey(scanId));
        if (!scan) {
            await safeAnswerCb(ctx, (0, i18n_1.t)('scanRequestExpired', ctx.userState?.language));
            return;
        }
        await this.cache.del(pendingScanKey(scanId));
        await safeAnswerCb(ctx);
        try {
            await ctx.sendChatAction('typing');
            await this.runScan(ctx, scan);
        }
        catch (error) {
            this.logger.error(`Error re-scanning receipt: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply((0, i18n_1.t)('receiptScanFailed', scan.language));
        }
    }
    async handleRescanCancelCallback(ctx, scanId) {
        await this.cache.del(pendingScanKey(scanId));
        await safeAnswerCb(ctx);
        await ctx.editMessageText((0, i18n_1.t)('receiptCancelled', ctx.userState?.language));
    }
    async runScan(ctx, scan) {
        const lang = scan.language;
        try {
            await this.subscriptionsService.trackAiUsage(scan.userId, 'ocr', bot_receipt_parts_1.OCR_COST_PER_PART, scan.accountId);
        }
        catch (e) {
            if (e instanceof common_1.ForbiddenException) {
                await ctx.reply((0, i18n_1.t)('aiLimitReached', lang));
                return;
            }
            throw e;
        }
        const receipt = scan.mimeType === 'application/pdf'
            ? await this.ocrService.parseReceiptPdf(scan.base64, scan.userId, scan.accountId, scan.caption)
            : await this.ocrService.parseReceipt(scan.base64, scan.userId, scan.accountId, scan.caption);
        const receiptId = (0, crypto_1.randomUUID)().slice(0, 8);
        const data = {
            userId: scan.userId,
            accountId: scan.accountId,
            accountName: scan.accountName,
            multiAccount: scan.multiAccount,
            ...this.receiptFields(receipt),
            receiptMimeType: scan.mimeType,
            parts: [{ imageBase64: scan.base64, mimeType: scan.mimeType }],
            caption: scan.caption,
            language: lang,
        };
        await this.cache.set(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);
        const sent = await ctx.reply(this.buildCardSummary(receipt, lang) + this.accountLine(data), this.cardMarkup(receiptId, lang));
        const messageId = sent?.message_id;
        if (messageId !== undefined) {
            data.cardChatId = ctx.chat?.id;
            data.cardMessageId = messageId;
            await this.cache.set(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);
        }
        if ((0, bot_receipt_parts_1.canBePart)(scan.base64, scan.mimeType)) {
            await this.cache.set(this.pointerKey(ctx), receiptId, PENDING_RECEIPT_TTL_SEC);
        }
    }
    receiptFields(receipt) {
        return {
            amount: receipt.amount,
            currencyCode: receipt.currencyCode,
            description: receipt.description,
            merchant: receipt.merchant ?? undefined,
            location: receipt.location,
            categorySplits: receipt.categorySplits ?? [],
            categoryId: receipt.categoryId,
            date: receipt.date,
            discountAmount: receipt.discountAmount,
            depositAmount: receipt.depositAmount,
            items: receipt.receiptItems || [],
            receiptFingerprint: receipt.fingerprint,
            scanAttestation: receipt.scanAttestation,
            mergeCandidate: (0, receipt_duplicate_service_1.receiptMergeCandidate)(receipt.possibleDuplicate),
            fuel: receipt.fuel ?? null,
        };
    }
    accountLine(data) {
        return (0, bot_account_1.accountFooter)(i18n_1.t, data.language, { name: data.accountName ?? '', multiAccount: !!data.multiAccount }, format_telegram_1.escapeHtml);
    }
    cardMarkup(receiptId, lang) {
        return {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('addExpense', lang), `receipt_add:${receiptId}`)],
                [
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('editItems', lang), `receipt_items:${receiptId}`),
                    telegraf_1.Markup.button.callback((0, i18n_1.t)('changeDate', lang), `receipt_date:${receiptId}`),
                ],
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', lang), `receipt_cancel:${receiptId}`)],
            ]),
        };
    }
    buildCardSummary(receipt, lang) {
        let summary = `${(0, i18n_1.t)('receiptScanned', lang)}\n\n`;
        summary += `<b>Amount:</b> ${(0, format_telegram_1.formatCurrency)(receipt.amount, receipt.currencyCode)}\n`;
        if (receipt.discountAmount) {
            summary += `<b>Discount:</b> ${(0, format_telegram_1.formatCurrency)(receipt.discountAmount, receipt.currencyCode)}\n`;
        }
        if (receipt.merchant) {
            summary += `<b>Merchant:</b> ${(0, format_telegram_1.escapeHtml)(receipt.merchant)}\n`;
        }
        if (receipt.description) {
            summary += `<b>Description:</b> ${(0, format_telegram_1.escapeHtml)(receipt.description)}\n`;
        }
        if (receipt.categorySuggestion) {
            summary += `<b>Category:</b> ${(0, format_telegram_1.escapeHtml)(receipt.categorySuggestion)}\n`;
        }
        if (receipt.date) {
            summary += `<b>Date:</b> ${receipt.date}\n`;
        }
        if (receipt.receiptItems && receipt.receiptItems.length > 0 && receipt.receiptItems.length <= 10) {
            summary += `\n<b>Items:</b>\n`;
            for (const item of receipt.receiptItems) {
                const qty = item.quantity && item.quantity > 1 ? `${item.quantity}× ` : '';
                summary += `  • ${qty}${(0, format_telegram_1.escapeHtml)(item.description)} — ${(0, format_telegram_1.formatCurrency)(item.totalPrice, receipt.currencyCode)}\n`;
            }
        }
        else if (receipt.receiptItems && receipt.receiptItems.length > 10) {
            summary += `\n<i>${receipt.receiptItems.length} items found</i>\n`;
        }
        const priceCheckLine = (0, bot_receipt_price_check_1.buildPriceCheckLine)(receipt, i18n_1.t, lang);
        if (priceCheckLine) {
            summary += `\n${priceCheckLine}\n`;
        }
        const categorySplitLine = (0, i18n_1.buildCategorySplitLine)(receipt.categorySplits ?? [], receipt.currencyCode, lang);
        if (categorySplitLine) {
            summary += `\n${(0, format_telegram_1.escapeHtml)(categorySplitLine)}\n`;
        }
        const duplicateLine = (0, shared_messages_1.buildDuplicateLine)(i18n_1.t, receipt.possibleDuplicate, lang);
        if (duplicateLine) {
            summary += `\n${(0, format_telegram_1.escapeHtml)(duplicateLine)}\n`;
        }
        return summary;
    }
    pointerKey(ctx) {
        const fromId = String(ctx.from.id);
        return (0, bot_receipt_parts_1.pendingPointerKey)('telegram', String(ctx.chat?.id ?? fromId), fromId);
    }
    async livePendingReceiptId(ctx, userId) {
        const receiptId = await this.cache.get(this.pointerKey(ctx));
        if (!receiptId)
            return null;
        const data = await this.cache.get(pendingReceiptKey(receiptId));
        if (!data || data.userId !== userId)
            return null;
        if ((data.parts?.length ?? 0) >= bot_receipt_parts_1.MAX_BOT_PARTS)
            return null;
        return receiptId;
    }
    async askContinuation(ctx, receiptId, scan) {
        const tmpId = (0, crypto_1.randomUUID)().slice(0, 8);
        await this.cache.set(questionScanKey(tmpId), scan, PENDING_RECEIPT_TTL_SEC);
        const lang = scan.language;
        await ctx.reply((0, i18n_1.t)('receiptContinuationQuestion', lang), {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('receiptContinuationYes', lang), `receipt_part:${receiptId}:${tmpId}`)],
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('receiptContinuationNo', lang), `receipt_new:${tmpId}`)],
            ]),
        });
    }
    async peekQuestionScan(ctx, tmpId) {
        const scan = await this.cache.get(questionScanKey(tmpId));
        if (!scan) {
            await safeAnswerCb(ctx, (0, i18n_1.t)('scanRequestExpired', ctx.userState?.language));
            return null;
        }
        if (!ctx.userState || ctx.userState.userId !== scan.userId) {
            await safeAnswerCb(ctx);
            return null;
        }
        return scan;
    }
    async withReceiptLock(ctx, receiptId, lang, work) {
        const ran = await (0, bot_receipt_parts_1.withReceiptLock)(this.cache, receiptBusyKey(receiptId), work);
        if (!ran)
            await safeAnswerCb(ctx, (0, i18n_1.t)('receiptBusy', lang));
        return ran;
    }
    async handleNewReceiptCallback(ctx, tmpId) {
        const scan = await this.peekQuestionScan(ctx, tmpId);
        if (!scan)
            return;
        await this.cache.del(questionScanKey(tmpId));
        await safeAnswerCb(ctx);
        try {
            await ctx.sendChatAction('typing');
            await this.scanOrWarn(ctx, scan);
        }
        catch (error) {
            this.logger.error(`Error scanning new receipt: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply((0, i18n_1.t)('receiptScanFailed', scan.language));
        }
    }
    async handlePartCallback(ctx, receiptId, tmpId) {
        const scan = await this.peekQuestionScan(ctx, tmpId);
        if (!scan)
            return;
        const lang = scan.language;
        await this.withReceiptLock(ctx, receiptId, lang, async () => {
            try {
                await this.continueReceipt(ctx, receiptId, tmpId, scan);
            }
            catch (error) {
                this.logger.error(`Error reading receipt parts: ${error}`, error instanceof Error ? error.stack : undefined);
                await ctx.reply((0, i18n_1.t)('receiptScanFailed', lang));
            }
        });
    }
    async continueReceipt(ctx, receiptId, tmpId, scan) {
        const lang = scan.language;
        const result = await (0, bot_receipt_parts_1.continueReceiptWithPart)({ cache: this.cache, subscriptions: this.subscriptionsService, ocr: this.ocrService }, {
            receiptKey: pendingReceiptKey(receiptId),
            part: { imageBase64: scan.base64, mimeType: scan.mimeType },
            userId: scan.userId,
            accountId: scan.accountId,
            ttlSec: PENDING_RECEIPT_TTL_SEC,
            onCharged: async () => {
                await this.cache.del(questionScanKey(tmpId));
                await safeAnswerCb(ctx);
                await ctx.editMessageText((0, i18n_1.t)('receiptPartsReading', lang)).catch(() => undefined);
            },
            onAppended: async () => {
                await this.cache.set(this.pointerKey(ctx), receiptId, PENDING_RECEIPT_TTL_SEC);
                await ctx.sendChatAction('typing');
            },
            apply: (current, receipt) => ({ ...current, ...this.receiptFields(receipt) }),
        });
        if (result.status === 'limit') {
            await safeAnswerCb(ctx);
            await ctx.reply((0, i18n_1.t)('aiLimitReached', lang));
            return;
        }
        if (result.status === 'refused') {
            const { key, params } = (0, bot_receipt_parts_1.partRefusalMessage)(result.reason);
            await ctx.reply((0, i18n_1.t)(key, lang, params));
            return;
        }
        if (result.status === 'superseded')
            return;
        const telegramUserId = String(ctx.from.id);
        await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingDateKey(telegramUserId));
        await this.replaceCard(ctx, receiptId, result.data, this.buildCardSummary(result.receipt, result.data.language) + this.accountLine(result.data));
        await ctx.deleteMessage().catch(() => undefined);
    }
    async replaceCard(ctx, receiptId, data, summary) {
        const markup = this.cardMarkup(receiptId, data.language);
        if (data.cardChatId !== undefined && data.cardMessageId !== undefined) {
            await ctx.telegram.deleteMessage(data.cardChatId, data.cardMessageId).catch((e) => {
                this.logger.warn(`old receipt card delete failed: ${e}`);
            });
        }
        const sent = await ctx.reply(summary, markup);
        const messageId = sent?.message_id;
        if (messageId !== undefined) {
            await this.cache.set(pendingReceiptKey(receiptId), { ...data, cardChatId: ctx.chat?.id, cardMessageId: messageId }, PENDING_RECEIPT_TTL_SEC);
        }
    }
    async clearPointer(ctx, receiptId) {
        if (!ctx.from)
            return;
        const key = this.pointerKey(ctx);
        if ((await this.cache.get(key)) === receiptId)
            await this.cache.del(key);
    }
    async handleReceiptAddCallback(ctx, receiptId, mode) {
        await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, () => this.saveReceipt(ctx, receiptId, mode));
    }
    async saveReceipt(ctx, receiptId, mode) {
        const data = await this.cache.get(pendingReceiptKey(receiptId));
        if (!data) {
            await safeAnswerCb(ctx, 'Receipt data expired. Please resend the photo.');
            return;
        }
        if (data.mergeCandidate && !mode) {
            await safeAnswerCb(ctx);
            await ctx.reply((0, format_telegram_1.escapeHtml)((0, i18n_1.t)('receiptMergeQuestion', data.language, { what: data.mergeCandidate.what })), {
                parse_mode: 'HTML',
                ...telegraf_1.Markup.inlineKeyboard([
                    [telegraf_1.Markup.button.callback((0, i18n_1.t)('receiptMergeYes', data.language), `receipt_merge:${receiptId}`)],
                    [telegraf_1.Markup.button.callback((0, i18n_1.t)('receiptKeepBoth', data.language), `receipt_keep:${receiptId}`)],
                    [telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', data.language), `receipt_cancel:${receiptId}`)],
                ]),
            });
            return;
        }
        await safeAnswerCb(ctx, 'Creating expense...');
        try {
            const resolvedSplits = await (0, receipt_split_items_1.resolveProposedSplits)(data.categorySplits ?? [], (name) => this.categoriesService.create(data.accountId, data.userId, { name, type: 'expense', icon: '🏷️' }));
            const itemCategoryIds = (0, receipt_split_items_1.buildItemCategoryMap)(resolvedSplits);
            const parts = data.parts ??
                (data.receiptImageBase64 ? [{ imageBase64: data.receiptImageBase64, mimeType: data.receiptMimeType }] : []);
            const { expense } = await this.expensesService.create(data.accountId, data.userId, {
                localId: (0, crypto_1.randomUUID)(),
                amount: data.amount,
                discountAmount: data.discountAmount || undefined,
                depositAmount: data.depositAmount || undefined,
                currencyCode: data.currencyCode,
                description: data.description,
                merchant: data.merchant,
                categoryId: data.categoryId || undefined,
                date: data.date ? `${data.date}T12:00:00.000Z` : new Date().toISOString(),
                source: 'ocr',
                location: data.location ?? undefined,
                splits: resolvedSplits.length ? resolvedSplits : undefined,
                receiptMimeType: data.receiptMimeType,
                receiptImageBase64: parts[0]?.imageBase64,
                receiptImageParts: parts.length > 1 ? parts.slice(1) : undefined,
                receiptFingerprint: data.receiptFingerprint,
                scanAttestation: data.scanAttestation,
                mergeWithExpenseId: mode === 'merge' ? data.mergeCandidate?.id : undefined,
                items: data.items.map((item, index) => ({
                    description: item.description,
                    canonicalName: item.canonicalName,
                    quantity: item.quantity || 1,
                    unitPrice: item.unitPrice || item.totalPrice,
                    totalPrice: item.totalPrice,
                    sortOrder: index,
                    categoryId: itemCategoryIds.get(index) ?? item.categoryId ?? undefined,
                })),
            });
            await this.cache.del(pendingReceiptKey(receiptId));
            await this.clearPointer(ctx, receiptId);
            await this.cache.del(awaitingItemEditKey(String(ctx.from.id)), awaitingDateKey(String(ctx.from.id)), awaitingFuelKey(String(ctx.from.id)));
            const reconciled = await this.shoppingListService
                .reconcileWithReceipt(data.accountId, data.items)
                .catch((e) => {
                this.logger.warn(`shoppingListService.reconcileWithReceipt failed: ${e}`);
                return { checkedLabels: [] };
            });
            const shoppingLine = (0, i18n_1.buildShoppingListReconciliationLine)(reconciled.checkedLabels, data.language);
            const confirmationText = `✅ Expense created: <b>${(0, format_telegram_1.formatCurrency)(data.amount, data.currencyCode)}</b> — ${(0, format_telegram_1.escapeHtml)(data.description)}` +
                (shoppingLine ? `\n${(0, format_telegram_1.escapeHtml)(shoppingLine)}` : '') +
                (mode === 'merge' && data.mergeCandidate
                    ? `\n${(0, format_telegram_1.escapeHtml)((0, i18n_1.t)('receiptMergedNote', data.language, { what: data.mergeCandidate.what }))}`
                    : '') +
                this.accountLine(data);
            try {
                await ctx.editMessageText(confirmationText, { parse_mode: 'HTML' });
            }
            catch (e) {
                this.logger.warn(`editMessageText failed after expense create: ${e}`);
                try {
                    await ctx.reply(confirmationText, { parse_mode: 'HTML' });
                }
                catch { }
            }
            if (expense) {
                const currentConversationId = ctx.userState?.conversationId ?? null;
                const telegramUserId = String(ctx.from.id);
                void this.chatActionRecorder
                    .recordExternalWrite({
                    userId: data.userId,
                    accountId: data.accountId,
                    conversationId: currentConversationId,
                    actionType: 'create_expense',
                    resultData: {
                        id: expense.id,
                        amount: Number(expense.amount),
                        currencyCode: expense.currencyCode,
                        description: expense.description,
                        category: expense?.category?.name,
                        date: expense.date,
                    },
                })
                    .then((newConversationId) => {
                    if (newConversationId !== currentConversationId) {
                        return this.linkService.updateConversationId(telegramUserId, newConversationId);
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PhotoHandler.recordUndoable'));
            }
            if (expense)
                await this.offerFuelLog(ctx, data, expense.id);
        }
        catch (error) {
            this.logger.error(`Error creating receipt expense: ${error}`);
            await safeAnswerCb(ctx, 'Failed to create expense.');
        }
    }
    async offerFuelLog(ctx, data, expenseId) {
        if (!this.fuelLog || !data.fuel)
            return;
        try {
            const created = await this.fuelLog.createOffer('telegram', {
                userId: data.userId,
                accountId: data.accountId,
                expenseId,
                fuel: data.fuel,
                currencyCode: data.currencyCode,
            });
            if (!created)
                return;
            const lang = data.language;
            await ctx.reply((0, bot_receipt_fuel_1.buildFuelOfferText)(created.offer, i18n_1.t, lang, format_telegram_1.escapeHtml), {
                parse_mode: 'HTML',
                ...telegraf_1.Markup.inlineKeyboard([
                    [telegraf_1.Markup.button.callback((0, bot_receipt_fuel_1.buildFuelOfferButton)(created.offer, i18n_1.t, lang), `fuel_log:${created.offerId}`)],
                    [telegraf_1.Markup.button.callback((0, i18n_1.t)('fuelLogSkip', lang), `fuel_skip:${created.offerId}`)],
                ]),
            });
        }
        catch (e) {
            this.logger.warn(`fuel-log offer failed: ${e}`);
        }
    }
    async handleFuelLogCallback(ctx, offerId) {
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
        if (result.status === 'not_owner')
            return;
        if (result.status === 'expired') {
            await ctx.reply((0, i18n_1.t)('fuelLogExpired', lang));
            return;
        }
        if (result.status === 'viewer') {
            await ctx.reply((0, i18n_1.t)('viewerRestricted', lang));
            return;
        }
        await ctx.reply((0, i18n_1.t)('fuelLogAskOdometer', lang, (0, bot_receipt_fuel_1.fuelOfferParams)(result.offer, format_telegram_1.escapeHtml)), {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([[telegraf_1.Markup.button.callback((0, i18n_1.t)('fuelLogSkip', lang), `fuel_skip:${offerId}`)]]),
        });
    }
    async handleFuelSkipCallback(ctx, offerId) {
        await safeAnswerCb(ctx);
        if (!this.fuelLog || !ctx.userState || !ctx.from)
            return;
        const skipped = await this.fuelLog.skip('telegram', String(ctx.from.id), offerId, ctx.userState.userId);
        if (!skipped)
            return;
        await ctx.editMessageText((0, i18n_1.t)('fuelLogSkipped', ctx.userState.language)).catch(() => undefined);
    }
    async handleFuelOdometerInput(ctx) {
        if (!this.fuelLog || !ctx.from)
            return false;
        const text = ctx.message && 'text' in ctx.message ? ctx.message.text?.trim() : '';
        if (!text)
            return false;
        const lang = ctx.userState?.language;
        const result = await this.fuelLog.consumeOdometer('telegram', String(ctx.from.id), text);
        switch (result.status) {
            case 'idle':
                return false;
            case 'invalid':
                await ctx.reply((0, i18n_1.t)('fuelLogInvalidOdometer', lang));
                return true;
            case 'viewer':
                await ctx.reply((0, i18n_1.t)('viewerRestricted', lang));
                return true;
            case 'failed':
                await ctx.reply((0, i18n_1.t)('fuelLogFailed', lang));
                return true;
            case 'saved':
                await ctx.reply((0, bot_receipt_fuel_1.buildFuelSavedText)(result.offer, result.odometerKm, i18n_1.t, lang, format_telegram_1.escapeHtml), { parse_mode: 'HTML' });
                return true;
        }
    }
    async handleDateCallback(ctx, receiptId) {
        try {
            const data = await this.cache.get(pendingReceiptKey(receiptId));
            if (!data) {
                await ctx.answerCbQuery('Expired');
                return;
            }
            const telegramUserId = String(ctx.from.id);
            await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingFuelKey(telegramUserId));
            await this.cache.set(awaitingDateKey(telegramUserId), receiptId, AWAITING_DATE_TTL_SEC);
            await ctx.answerCbQuery('');
            await ctx.reply((0, i18n_1.t)('sendDate', data.language), { parse_mode: 'HTML' });
        }
        catch (error) {
            this.logger.error(`Error in date callback: ${error}`);
        }
    }
    async handleDateInput(ctx) {
        const telegramUserId = String(ctx.from.id);
        const receiptId = await this.cache.get(awaitingDateKey(telegramUserId));
        if (!receiptId)
            return false;
        const data = await this.cache.get(pendingReceiptKey(receiptId));
        if (!data) {
            await this.cache.del(awaitingDateKey(telegramUserId));
            return false;
        }
        const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text?.trim() : '';
        if (!text)
            return false;
        const match = text.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
        if (!match) {
            await ctx.reply((0, i18n_1.t)('invalidDate', data.language));
            return true;
        }
        const [, day, month, year] = match;
        const dateStr = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        const parsed = new Date(dateStr);
        if (isNaN(parsed.getTime())) {
            await ctx.reply((0, i18n_1.t)('invalidDate', data.language));
            return true;
        }
        const box = {};
        const ran = await (0, bot_receipt_parts_1.withReceiptLock)(this.cache, receiptBusyKey(receiptId), async () => {
            const fresh = await this.cache.get(pendingReceiptKey(receiptId));
            if (!fresh)
                return;
            fresh.date = dateStr;
            await this.cache.set(pendingReceiptKey(receiptId), fresh, PENDING_RECEIPT_TTL_SEC);
            box.data = fresh;
        });
        if (!ran) {
            await ctx.reply((0, i18n_1.t)('receiptBusy', data.language));
            return true;
        }
        await this.cache.del(awaitingDateKey(telegramUserId));
        if (!box.data)
            return false;
        const updated = box.data;
        const lang = updated.language;
        const formattedDate = `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`;
        let summary = `${(0, i18n_1.t)('dateUpdated', lang, { date: formattedDate })}\n\n`;
        summary += `<b>Amount:</b> ${(0, format_telegram_1.formatCurrency)(updated.amount, updated.currencyCode)}\n`;
        if (updated.discountAmount) {
            summary += `<b>Discount:</b> ${(0, format_telegram_1.formatCurrency)(updated.discountAmount, updated.currencyCode)}\n`;
        }
        if (updated.description) {
            summary += `<b>Description:</b> ${(0, format_telegram_1.escapeHtml)(updated.description)}\n`;
        }
        summary += `<b>Date:</b> ${formattedDate}\n`;
        await ctx.reply(summary, {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('addExpense', lang), `receipt_add:${receiptId}`)],
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', lang), `receipt_cancel:${receiptId}`)],
            ]),
        });
        return true;
    }
    async handleItemsCallback(ctx, receiptId) {
        try {
            await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
                const data = await this.cache.get(pendingReceiptKey(receiptId));
                if (!data) {
                    await safeAnswerCb(ctx, 'Expired');
                    return;
                }
                const telegramUserId = String(ctx.from.id);
                await this.cache.del(awaitingDateKey(telegramUserId), awaitingFuelKey(telegramUserId));
                await this.cache.set(awaitingItemEditKey(telegramUserId), receiptId, AWAITING_ITEM_EDIT_TTL_SEC);
                await safeAnswerCb(ctx, '');
                data.items = (0, receipt_item_edit_1.seedItemGroups)(data.items, data.categorySplits ?? []);
                await this.cache.set(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);
                await ctx.reply((0, i18n_1.t)('itemEditHint', data.language), { parse_mode: 'HTML' });
                await this.sendItemEditView(ctx, receiptId, data);
            });
        }
        catch (error) {
            this.logger.error(`Error in items callback: ${error}`);
        }
    }
    async handleItemEditInput(ctx) {
        const telegramUserId = String(ctx.from.id);
        const receiptId = await this.cache.get(awaitingItemEditKey(telegramUserId));
        if (!receiptId)
            return false;
        const data = await this.cache.get(pendingReceiptKey(receiptId));
        if (!data) {
            await this.cache.del(awaitingItemEditKey(telegramUserId));
            return false;
        }
        const text = ctx.message && 'text' in ctx.message ? ctx.message.text?.trim() : '';
        if (!text)
            return false;
        const command = (0, receipt_item_edit_1.parseItemEditCommand)(text);
        if (!command) {
            await ctx.reply(`${(0, i18n_1.t)('itemEditInvalid', data.language)}\n\n${(0, i18n_1.t)('itemEditHint', data.language)}`, {
                parse_mode: 'HTML',
            });
            return true;
        }
        let consumed = true;
        const ran = await (0, bot_receipt_parts_1.withReceiptLock)(this.cache, receiptBusyKey(receiptId), async () => {
            const fresh = await this.cache.get(pendingReceiptKey(receiptId));
            if (!fresh || (await this.cache.get(awaitingItemEditKey(telegramUserId))) !== receiptId) {
                consumed = false;
                return;
            }
            const data = fresh;
            const outcome = (0, receipt_item_edit_1.applyItemEditCommand)(data.items, data.amount, command);
            if (!outcome.ok) {
                await ctx.reply(this.itemEditErrorText(outcome.error, command, data.language), {
                    parse_mode: 'HTML',
                });
                return;
            }
            data.items = outcome.items;
            data.amount = outcome.total;
            data.categorySplits = (0, receipt_item_edit_1.recomputeSplits)({
                items: outcome.items,
                total: outcome.total,
                discount: data.discountAmount,
                deposit: data.depositAmount,
                existing: data.categorySplits ?? [],
            });
            await this.cache.set(pendingReceiptKey(receiptId), data, PENDING_RECEIPT_TTL_SEC);
            await this.sendItemEditView(ctx, receiptId, data, (0, i18n_1.t)('itemsUpdated', data.language));
        });
        if (!ran)
            await ctx.reply((0, i18n_1.t)('receiptBusy', data.language));
        return consumed;
    }
    async sendItemEditView(ctx, receiptId, data, header) {
        const lang = data.language;
        const block = (0, format_telegram_1.escapeHtml)((0, i18n_1.buildItemListBlock)(data.items, data.currencyCode, data.amount, lang));
        const splitLine = (0, i18n_1.buildCategorySplitLine)(data.categorySplits ?? [], data.currencyCode, lang);
        const body = [header, block, splitLine ? (0, format_telegram_1.escapeHtml)(splitLine) : '']
            .filter(Boolean)
            .join('\n\n');
        await ctx.reply(body, {
            parse_mode: 'HTML',
            ...telegraf_1.Markup.inlineKeyboard([
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('addExpense', lang), `receipt_add:${receiptId}`)],
                [telegraf_1.Markup.button.callback((0, i18n_1.t)('cancel', lang), `receipt_cancel:${receiptId}`)],
            ]),
        });
    }
    itemEditErrorText(error, command, lang) {
        if (error === 'no_such_line') {
            const index = 'index' in command ? command.index : undefined;
            return (0, i18n_1.t)('itemEditNoSuchLine', lang, { index: String(index ?? '') });
        }
        if (error === 'invalid_amount')
            return (0, i18n_1.t)('itemEditInvalidAmount', lang);
        return (0, i18n_1.t)('itemEditEmptyDescription', lang);
    }
    async handleReceiptCancelCallback(ctx, receiptId) {
        await this.withReceiptLock(ctx, receiptId, ctx.userState?.language, async () => {
            const telegramUserId = String(ctx.from.id);
            await this.cache.del(pendingReceiptKey(receiptId));
            await this.cache.del(awaitingItemEditKey(telegramUserId), awaitingDateKey(telegramUserId), awaitingFuelKey(telegramUserId));
            await this.clearPointer(ctx, receiptId);
            await ctx.answerCbQuery('Cancelled.');
            await ctx.editMessageText((0, i18n_1.t)('receiptCancelled', ctx.userState?.language));
        });
    }
};
exports.PhotoHandler = PhotoHandler;
exports.PhotoHandler = PhotoHandler = PhotoHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(8, (0, common_1.Optional)()),
    __param(9, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [ocr_service_1.OcrService,
        expenses_service_1.ExpensesService,
        usage_tracking_service_1.UsageTrackingService,
        categories_service_1.CategoriesService,
        shopping_list_service_1.ShoppingListService,
        cache_service_1.CacheService,
        chat_action_recorder_service_1.ChatActionRecorderService,
        telegram_link_service_1.TelegramLinkService,
        receipt_duplicate_service_1.ReceiptDuplicateService,
        bot_receipt_fuel_1.BotReceiptFuelService])
], PhotoHandler);
//# sourceMappingURL=photo.handler.js.map