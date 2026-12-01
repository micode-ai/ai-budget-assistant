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
const crypto_1 = require("crypto");
const ioredis_1 = require("ioredis");
const ocr_service_1 = require("../../ai/services/ocr.service");
const expenses_service_1 = require("../../expenses/expenses.service");
const receipt_duplicate_service_1 = require("../../expenses/receipt-duplicate.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const categories_service_1 = require("../../categories/categories.service");
const shopping_list_service_1 = require("../../shopping-list/shopping-list.service");
const slack_client_service_1 = require("../slack-client.service");
const slack_link_service_1 = require("../slack-link.service");
const types_1 = require("../types");
const bot_account_1 = require("../../../common/utils/bot-account");
const i18n_1 = require("../helpers/i18n");
const shared_messages_1 = require("../../../common/bot-i18n/shared-messages");
const receipt_item_edit_1 = require("../../../common/utils/receipt-item-edit");
const receipt_split_items_1 = require("../../ai/utils/receipt-split-items");
const chat_action_recorder_service_1 = require("../../ai/services/chat-action-recorder.service");
const bot_receipt_price_check_1 = require("../../../common/bot-receipt-price-check");
const bot_receipt_fuel_1 = require("../../../common/bot-receipt-fuel");
const fire_and_forget_1 = require("../../../common/utils/fire-and-forget");
const cache_service_1 = require("../../../common/cache/cache.service");
const bot_receipt_parts_1 = require("../../../common/bot-receipt-parts");
const PENDING_RECEIPT_TTL_SEC = 1800;
const pendingReceiptKey = (shortId) => `slack:receipt:${shortId}`;
const questionScanKey = (tmpId) => `slack:scan:${tmpId}`;
const receiptBusyKey = (shortId) => `slack:receipt-busy:${shortId}`;
const awaitingFuelKey = (slackUserId) => (0, bot_receipt_fuel_1.awaitingFuelOdometerKey)('slack', slackUserId);
function sniffImageMime(buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
        return 'image/jpeg';
    if (buffer.length >= 4 && buffer.readUInt32BE(0) === 0x89504e47)
        return 'image/png';
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
        return 'image/webp';
    }
    return null;
}
let PhotoHandler = PhotoHandler_1 = class PhotoHandler {
    constructor(ocrService, expensesService, subscriptionsService, categoriesService, shoppingListService, client, chatActionRecorder, linkService, redis, cache, receiptDuplicates, fuelLog) {
        this.ocrService = ocrService;
        this.expensesService = expensesService;
        this.subscriptionsService = subscriptionsService;
        this.categoriesService = categoriesService;
        this.shoppingListService = shoppingListService;
        this.client = client;
        this.chatActionRecorder = chatActionRecorder;
        this.linkService = linkService;
        this.redis = redis;
        this.cache = cache;
        this.receiptDuplicates = receiptDuplicates;
        this.fuelLog = fuelLog;
        this.logger = new common_1.Logger(PhotoHandler_1.name);
    }
    async handleImages(files, userState) {
        for (const file of files) {
            await this.handleImage(file, userState);
        }
    }
    async handleImage(file, userState) {
        const { userId, accountId, channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            if (userState.accountRole === 'viewer') {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('viewerRestricted', language));
                return;
            }
            const imageUrl = file.url_private_download;
            if (!imageUrl) {
                this.logger.warn(`Image file ${file.id} has no url_private_download`);
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptScanFailed', language));
                return;
            }
            const { buffer, mimeType } = await this.client.downloadFile(teamId, imageUrl, file.mimetype);
            const base64 = buffer.toString('base64');
            const scan = {
                userId,
                accountId,
                slackUserId: userState.slackUserId,
                accountName: userState.accountName,
                multiAccount: userState.multiAccount,
                slackTeamId: teamId,
                channel,
                language,
                base64,
                mimeType: mimeType || 'image/jpeg',
            };
            const fitsAsPart = (0, bot_receipt_parts_1.canBePart)(scan.base64, scan.mimeType);
            const pendingId = await this.livePendingReceiptId(userState);
            if (!fitsAsPart) {
                const part = await this.thumbnailPart(file, teamId);
                if (part)
                    scan.part = part;
            }
            if (pendingId) {
                if (fitsAsPart || scan.part) {
                    await this.askContinuation(pendingId, scan);
                }
                else {
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptPartTooLarge', language));
                }
                return;
            }
            await this.scanOrWarn(scan);
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleImage error for ${userState.channel}: ${error}`);
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('receiptScanFailed', userState.language));
        }
    }
    async handleDocument(file, userState) {
        const { userId, accountId, channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            if (userState.accountRole === 'viewer') {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('viewerRestricted', language));
                return;
            }
            const mimeType = file.mimetype;
            if (!mimeType?.startsWith('image/') && mimeType !== 'application/pdf') {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptScanFailed', language));
                return;
            }
            const docUrl = file.url_private_download;
            if (!docUrl) {
                this.logger.warn(`Document file ${file.id} has no url_private_download`);
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptScanFailed', language));
                return;
            }
            const { buffer } = await this.client.downloadFile(teamId, docUrl, file.mimetype);
            const base64 = buffer.toString('base64');
            await this.scanOrWarn({
                userId,
                accountId,
                slackUserId: userState.slackUserId,
                accountName: userState.accountName,
                multiAccount: userState.multiAccount,
                slackTeamId: teamId,
                channel,
                language,
                base64,
                mimeType,
            });
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleDocument error for ${userState.channel}: ${error}`);
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('receiptScanFailed', userState.language));
        }
    }
    async scanOrWarn(scan) {
        const { slackTeamId: teamId, channel, language, accountId, base64 } = scan;
        const duplicate = (await this.receiptDuplicates?.findByFingerprint(accountId, (0, receipt_duplicate_service_1.receiptFingerprint)(base64))) ?? null;
        if (!duplicate) {
            await this.runScan(scan);
            return;
        }
        const scanId = (0, crypto_1.randomUUID)().slice(0, 8);
        await this.redis.set(`slack:dupscan:${scanId}`, JSON.stringify(scan), 'EX', 1800);
        await this.client.sendButtons(teamId, channel, (0, i18n_1.t)('receiptDuplicateExact', language, { what: (0, shared_messages_1.describeDuplicate)(duplicate) }), [
            { id: `receipt_rescan:${scanId}`, title: (0, i18n_1.t)('scanAnyway', language) },
            { id: `receipt_rescan_x:${scanId}`, title: (0, i18n_1.t)('cancel', language) },
        ]);
    }
    async handleRescanCallback(scanId, userState) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            const raw = await this.redis.get(`slack:dupscan:${scanId}`);
            if (!raw) {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('scanRequestExpired', language));
                return;
            }
            await this.redis.del(`slack:dupscan:${scanId}`);
            const scan = JSON.parse(raw);
            await this.runScan(scan);
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleRescanCallback error for ${channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptScanFailed', language));
        }
    }
    async handleRescanCancelCallback(scanId, userState) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            await this.redis.del(`slack:dupscan:${scanId}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptCancelled', language));
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleRescanCancelCallback error for ${channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async runScan(scan) {
        const { userId, accountId, slackTeamId: teamId, channel, language, base64, mimeType } = scan;
        let ts;
        try {
            try {
                await this.subscriptionsService.trackAiUsage(userId, 'ocr', 2.0, accountId);
            }
            catch (e) {
                if (e instanceof common_1.ForbiddenException) {
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('aiLimitReached', language));
                    return;
                }
                throw e;
            }
            ts = await this.client.postPlaceholder(teamId, channel, (0, i18n_1.t)('thinking', language));
            const receipt = mimeType === 'application/pdf'
                ? await this.ocrService.parseReceiptPdf(base64, userId, accountId)
                : await this.ocrService.parseReceipt(base64, userId, accountId);
            if (!receipt || receipt.amount <= 0) {
                await this.client.replyText(teamId, channel, ts, (0, i18n_1.t)('receiptScanFailed', language));
                return;
            }
            const shortId = (0, crypto_1.randomUUID)().slice(0, 8);
            const data = {
                userId,
                accountId,
                accountName: scan.accountName,
                multiAccount: scan.multiAccount,
                amount: receipt.amount,
                currencyCode: receipt.currencyCode,
                description: receipt.description,
                categoryId: receipt.categoryId,
                date: receipt.date,
                discountAmount: receipt.discountAmount,
                depositAmount: receipt.depositAmount,
                merchant: receipt.merchant,
                location: receipt.location,
                categorySplits: receipt.categorySplits ?? [],
                items: receipt.receiptItems || [],
                parts: [scan.part ?? { imageBase64: base64, mimeType }],
                originalImage: scan.part ? { imageBase64: base64, mimeType } : undefined,
                receiptMimeType: mimeType,
                cardTs: ts,
                receiptFingerprint: receipt.fingerprint,
                scanAttestation: receipt.scanAttestation,
                mergeCandidate: (0, receipt_duplicate_service_1.receiptMergeCandidate)(receipt.possibleDuplicate),
                fuel: receipt.fuel ?? null,
                language,
            };
            await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify(data), 'EX', 1800);
            const cardTs = await this.client.replyButtons(teamId, channel, ts, this.buildCardSummary(receipt, language) + this.accountLine(data), this.cardButtons(shortId, language));
            if (cardTs && cardTs !== ts) {
                await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify({ ...data, cardTs }), 'EX', 1800);
            }
            if (scan.slackUserId && (scan.part || (0, bot_receipt_parts_1.canBePart)(base64, mimeType))) {
                await this.cache.set(this.pointerKey(channel, scan.slackUserId), shortId, PENDING_RECEIPT_TTL_SEC);
            }
        }
        catch (error) {
            this.logger.error(`PhotoHandler.runScan error for ${channel}: ${error}`);
            await this.client.replyText(teamId, channel, ts, (0, i18n_1.t)('receiptScanFailed', language));
        }
    }
    accountLine(data) {
        return (0, bot_account_1.accountFooter)(i18n_1.t, data.language, { name: data.accountName ?? '', multiAccount: !!data.multiAccount });
    }
    buildCardSummary(receipt, language) {
        let summary = this.buildSummaryText(receipt.amount, receipt.currencyCode, receipt.date, receipt.merchant, language);
        const priceCheckLine = (0, bot_receipt_price_check_1.buildPriceCheckLine)(receipt, i18n_1.t, language);
        if (priceCheckLine) {
            summary += `\n${priceCheckLine}`;
        }
        const categorySplitLine = (0, i18n_1.buildCategorySplitLine)(receipt.categorySplits ?? [], receipt.currencyCode, language);
        if (categorySplitLine) {
            summary += `\n${categorySplitLine}`;
        }
        const duplicateLine = (0, shared_messages_1.buildDuplicateLine)(i18n_1.t, receipt.possibleDuplicate, language);
        if (duplicateLine) {
            summary += `\n${duplicateLine}`;
        }
        return summary;
    }
    cardButtons(shortId, language) {
        return [
            { id: `receipt_add:${shortId}`, title: (0, i18n_1.t)('addExpense', language) },
            { id: `receipt_items:${shortId}`, title: (0, i18n_1.t)('editItems', language) },
            { id: `receipt_date:${shortId}`, title: (0, i18n_1.t)('changeDate', language) },
            { id: `receipt_cancel:${shortId}`, title: (0, i18n_1.t)('cancel', language) },
        ];
    }
    pointerKey(channel, slackUserId) {
        return (0, bot_receipt_parts_1.pendingPointerKey)('slack', channel, slackUserId);
    }
    async livePendingReceiptId(userState) {
        const shortId = await this.cache.get(this.pointerKey(userState.channel, userState.slackUserId));
        if (!shortId)
            return null;
        const data = await this.cache.get(pendingReceiptKey(shortId));
        if (!data || data.userId !== userState.userId)
            return null;
        if ((data.parts?.length ?? 0) >= bot_receipt_parts_1.MAX_BOT_PARTS)
            return null;
        return shortId;
    }
    async askContinuation(shortId, scan) {
        const tmpId = (0, crypto_1.randomUUID)().slice(0, 8);
        await this.cache.set(questionScanKey(tmpId), scan, PENDING_RECEIPT_TTL_SEC);
        const { slackTeamId, channel, language } = scan;
        const questionTs = await this.client.sendButtons(slackTeamId, channel, (0, i18n_1.t)('receiptContinuationQuestion', language), [
            { id: `receipt_part:${shortId}:${tmpId}`, title: (0, i18n_1.t)('receiptContinuationYes', language) },
            { id: `receipt_new:${tmpId}`, title: (0, i18n_1.t)('receiptContinuationNo', language) },
        ]);
        if (questionTs) {
            await this.cache.set(questionScanKey(tmpId), { ...scan, questionTs }, PENDING_RECEIPT_TTL_SEC);
        }
    }
    async peekQuestionScan(tmpId, userState) {
        const scan = await this.cache.get(questionScanKey(tmpId));
        if (!scan) {
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('scanRequestExpired', userState.language));
            return null;
        }
        if (scan.userId !== userState.userId)
            return null;
        return scan;
    }
    async lockReceipt(shortId, userState, work) {
        const ran = await (0, bot_receipt_parts_1.withReceiptLock)(this.cache, receiptBusyKey(shortId), work);
        if (!ran) {
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('receiptBusy', userState.language));
        }
    }
    async handleNewReceiptCallback(tmpId, userState) {
        try {
            const scan = await this.peekQuestionScan(tmpId, userState);
            if (!scan)
                return;
            await this.cache.del(questionScanKey(tmpId));
            await this.scanOrWarn(scan);
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleNewReceiptCallback error for ${userState.channel}: ${error}`);
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('receiptScanFailed', userState.language));
        }
    }
    async handlePartCallback(shortId, tmpId, userState) {
        const { slackTeamId: teamId, channel, language } = userState;
        try {
            const scan = await this.peekQuestionScan(tmpId, userState);
            if (!scan)
                return;
            await this.lockReceipt(shortId, userState, async () => {
                try {
                    await this.continueReceipt(shortId, tmpId, scan);
                }
                catch (error) {
                    this.logger.error(`PhotoHandler.continueReceipt error for ${channel}: ${error}`);
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptScanFailed', language));
                }
            });
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handlePartCallback error for ${channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async continueReceipt(shortId, tmpId, scan) {
        const { slackTeamId: teamId, channel, language } = scan;
        const slackUserId = scan.slackUserId;
        const result = await (0, bot_receipt_parts_1.continueReceiptWithPart)({ cache: this.cache, subscriptions: this.subscriptionsService, ocr: this.ocrService }, {
            receiptKey: pendingReceiptKey(shortId),
            part: scan.part ?? { imageBase64: scan.base64, mimeType: scan.mimeType },
            userId: scan.userId,
            accountId: scan.accountId,
            ttlSec: PENDING_RECEIPT_TTL_SEC,
            onCharged: async () => {
                await this.cache.del(questionScanKey(tmpId));
                if (scan.questionTs) {
                    await this.client
                        .updateText(teamId, channel, scan.questionTs, (0, i18n_1.t)('receiptPartsReading', language))
                        .catch(() => undefined);
                }
            },
            onAppended: () => this.cache.set(this.pointerKey(channel, slackUserId), shortId, PENDING_RECEIPT_TTL_SEC),
            apply: (current, receipt) => ({ ...current, ...this.receiptFields(receipt) }),
        });
        if (result.status === 'limit') {
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('aiLimitReached', language));
            return;
        }
        if (result.status === 'refused') {
            const { key, params } = (0, bot_receipt_parts_1.partRefusalMessage)(result.reason);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)(key, language, params));
            return;
        }
        if (result.status === 'superseded')
            return;
        await this.cache.del(`slack:awaiting_item_edit:${slackUserId}`, `slack:awaiting_date:${slackUserId}`);
        await this.replaceCard(teamId, channel, shortId, result.data, this.buildCardSummary(result.receipt, language) + this.accountLine(result.data));
        if (scan.questionTs) {
            await this.client.deleteMessage(teamId, channel, scan.questionTs).catch(() => undefined);
        }
    }
    async replaceCard(teamId, channel, shortId, data, summary) {
        const buttons = this.cardButtons(shortId, data.language);
        if (data.cardTs) {
            await this.client.deleteMessage(teamId, channel, data.cardTs).catch((e) => {
                this.logger.warn(`old receipt card delete failed: ${e}`);
            });
        }
        const ts = await this.client.sendButtons(teamId, channel, summary, buttons);
        if (ts) {
            const current = await this.cache.get(pendingReceiptKey(shortId));
            if (current)
                await this.cache.set(pendingReceiptKey(shortId), { ...current, cardTs: ts }, PENDING_RECEIPT_TTL_SEC);
        }
    }
    async thumbnailPart(file, teamId) {
        for (const url of [file.thumb_1024, file.thumb_720]) {
            if (!url)
                continue;
            try {
                const { buffer } = await this.client.downloadFile(teamId, url, file.mimetype);
                const mimeType = sniffImageMime(buffer) ?? file.mimetype;
                const imageBase64 = buffer.toString('base64');
                if ((0, bot_receipt_parts_1.canBePart)(imageBase64, mimeType))
                    return { imageBase64, mimeType };
            }
            catch (e) {
                this.logger.warn(`thumbnail download failed for ${file.id}: ${e}`);
            }
        }
        return null;
    }
    receiptFields(receipt) {
        return {
            amount: receipt.amount,
            currencyCode: receipt.currencyCode,
            description: receipt.description,
            categoryId: receipt.categoryId,
            date: receipt.date,
            discountAmount: receipt.discountAmount,
            depositAmount: receipt.depositAmount,
            merchant: receipt.merchant,
            location: receipt.location,
            categorySplits: receipt.categorySplits ?? [],
            items: receipt.receiptItems || [],
            receiptFingerprint: receipt.fingerprint,
            scanAttestation: receipt.scanAttestation,
            mergeCandidate: (0, receipt_duplicate_service_1.receiptMergeCandidate)(receipt.possibleDuplicate),
            fuel: receipt.fuel ?? null,
        };
    }
    async clearPointer(userState, shortId) {
        const key = this.pointerKey(userState.channel, userState.slackUserId);
        if ((await this.cache.get(key)) === shortId)
            await this.cache.del(key);
    }
    async handleDateInput(text, userState) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            const shortId = await this.redis.get(`slack:awaiting_date:${userState.slackUserId}`);
            if (!shortId)
                return false;
            const match = text.trim().match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/);
            if (!match) {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('invalidDate', language));
                return true;
            }
            const [, day, month, year] = match;
            const dateStr = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
            const parsed = new Date(dateStr);
            if (isNaN(parsed.getTime())) {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('invalidDate', language));
                return true;
            }
            await this.lockReceipt(shortId, userState, async () => {
                const raw = await this.redis.get(`slack:receipt:${shortId}`);
                if (!raw) {
                    await this.redis.del(`slack:awaiting_date:${userState.slackUserId}`);
                    await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Expired.`);
                    return;
                }
                const data = JSON.parse(raw);
                data.date = dateStr;
                await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify(data), 'EX', 1800);
                await this.redis.del(`slack:awaiting_date:${userState.slackUserId}`);
                const formattedDate = `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`;
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('dateUpdated', language, { date: formattedDate }));
                const summary = this.buildSummaryText(data.amount, data.currencyCode, dateStr, data.merchant, language);
                const cardTs = await this.client.sendButtons(teamId, channel, summary, this.cardButtons(shortId, language));
                if (cardTs) {
                    await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify({ ...data, cardTs }), 'EX', 1800);
                }
            });
            return true;
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleDateInput error for ${userState.channel}: ${error}`);
            return false;
        }
    }
    async handleReceiptAddCallback(shortId, userState, mode) {
        try {
            await this.lockReceipt(shortId, userState, () => this.saveReceipt(shortId, userState, mode));
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleReceiptAddCallback error for ${userState.channel}: ${error}`);
            await this.client.sendText(userState.slackTeamId, userState.channel, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async saveReceipt(shortId, userState, mode) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            const raw = await this.redis.get(`slack:receipt:${shortId}`);
            if (!raw) {
                await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Expired.`);
                return;
            }
            const data = JSON.parse(raw);
            if (data.mergeCandidate && !mode) {
                await this.client.sendButtons(teamId, channel, (0, i18n_1.t)('receiptMergeQuestion', language, { what: data.mergeCandidate.what }), [
                    { id: `receipt_merge:${shortId}`, title: (0, i18n_1.t)('receiptMergeYes', language) },
                    { id: `receipt_keep:${shortId}`, title: (0, i18n_1.t)('receiptKeepBoth', language) },
                    { id: `receipt_cancel:${shortId}`, title: (0, i18n_1.t)('cancel', language) },
                ]);
                return;
            }
            const resolvedSplits = await (0, receipt_split_items_1.resolveProposedSplits)(data.categorySplits ?? [], (name) => this.categoriesService.create(data.accountId, data.userId, { name, type: 'expense', icon: '🏷️' }));
            const itemCategoryIds = (0, receipt_split_items_1.buildItemCategoryMap)(resolvedSplits);
            const parts = data.parts ??
                (data.receiptImageBase64 ? [{ imageBase64: data.receiptImageBase64, mimeType: data.receiptMimeType }] : []);
            const image = parts.length <= 1 && data.originalImage ? data.originalImage : parts[0];
            const { expense } = await this.expensesService.create(data.accountId, data.userId, {
                localId: (0, crypto_1.randomUUID)(),
                amount: data.amount,
                discountAmount: data.discountAmount || undefined,
                depositAmount: data.depositAmount || undefined,
                currencyCode: data.currencyCode,
                description: data.description,
                merchant: data.merchant ?? undefined,
                categoryId: data.categoryId || undefined,
                date: data.date ? `${data.date}T12:00:00.000Z` : new Date().toISOString(),
                source: 'ocr',
                location: data.location ?? undefined,
                splits: resolvedSplits.length ? resolvedSplits : undefined,
                receiptImageBase64: image?.imageBase64,
                receiptImageParts: parts.length > 1 ? parts.slice(1) : undefined,
                receiptMimeType: image?.mimeType ?? data.receiptMimeType,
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
            await this.redis.del(`slack:receipt:${shortId}`);
            await this.clearPointer(userState, shortId);
            await this.redis.del(`slack:awaiting_date:${userState.slackUserId}`);
            await this.redis.del(`slack:awaiting_item_edit:${userState.slackUserId}`, awaitingFuelKey(userState.slackUserId));
            const reconciled = await this.shoppingListService
                .reconcileWithReceipt(data.accountId, data.items)
                .catch((e) => {
                this.logger.warn(`shoppingListService.reconcileWithReceipt failed: ${e}`);
                return { checkedLabels: [] };
            });
            const shoppingLine = (0, i18n_1.buildShoppingListReconciliationLine)(reconciled.checkedLabels, language);
            const amountStr = `${data.amount} ${data.currencyCode}`;
            await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('expenseCreated', language)}: *${amountStr}* — ${data.description}` +
                (shoppingLine ? `\n${shoppingLine}` : '') +
                (mode === 'merge' && data.mergeCandidate
                    ? `\n${(0, i18n_1.t)('receiptMergedNote', language, { what: data.mergeCandidate.what })}`
                    : '') +
                this.accountLine(data));
            if (expense) {
                const currentConversationId = userState.conversationId;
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
                        return this.linkService.updateConversationId(userState.slackUserId, newConversationId);
                    }
                })
                    .catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'PhotoHandler.recordUndoable'));
            }
            if (expense)
                await this.offerFuelLog(data, expense.id, userState);
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleReceiptAddCallback error for ${userState.channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async offerFuelLog(data, expenseId, userState) {
        if (!this.fuelLog || !data.fuel)
            return;
        const { slackTeamId: teamId, channel, language } = userState;
        try {
            const created = await this.fuelLog.createOffer('slack', {
                userId: data.userId,
                accountId: data.accountId,
                expenseId,
                fuel: data.fuel,
                currencyCode: data.currencyCode,
            });
            if (!created)
                return;
            await this.client.sendButtons(teamId, channel, (0, bot_receipt_fuel_1.buildFuelOfferText)(created.offer, i18n_1.t, language), [
                { id: `fuel_log:${created.offerId}`, title: (0, bot_receipt_fuel_1.buildFuelOfferButton)(created.offer, i18n_1.t, language) },
                { id: `fuel_skip:${created.offerId}`, title: (0, i18n_1.t)('fuelLogSkip', language) },
            ]);
        }
        catch (e) {
            this.logger.warn(`fuel-log offer failed: ${e}`);
        }
    }
    async handleFuelLogCallback(offerId, userState) {
        const { slackTeamId: teamId, channel, language, slackUserId } = userState;
        if (!this.fuelLog)
            return;
        try {
            const result = await this.fuelLog.arm('slack', slackUserId, offerId, userState.userId, [
                `slack:awaiting_item_edit:${slackUserId}`,
                `slack:awaiting_date:${slackUserId}`,
            ]);
            if (result.status === 'not_owner')
                return;
            if (result.status === 'expired') {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('fuelLogExpired', language));
                return;
            }
            if (result.status === 'viewer') {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('viewerRestricted', language));
                return;
            }
            await this.client.sendButtons(teamId, channel, (0, i18n_1.t)('fuelLogAskOdometer', language, (0, bot_receipt_fuel_1.fuelOfferParams)(result.offer)), [
                { id: `fuel_skip:${offerId}`, title: (0, i18n_1.t)('fuelLogSkip', language) },
            ]);
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleFuelLogCallback error for ${channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async handleFuelSkipCallback(offerId, userState) {
        const { slackTeamId: teamId, channel, language, slackUserId } = userState;
        if (!this.fuelLog)
            return;
        try {
            if (await this.fuelLog.skip('slack', slackUserId, offerId, userState.userId)) {
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('fuelLogSkipped', language));
            }
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleFuelSkipCallback error for ${channel}: ${error}`);
        }
    }
    async handleFuelOdometerInput(text, userState) {
        const { slackTeamId: teamId, channel, language, slackUserId } = userState;
        if (!this.fuelLog)
            return false;
        try {
            const result = await this.fuelLog.consumeOdometer('slack', slackUserId, text);
            switch (result.status) {
                case 'idle':
                    return false;
                case 'invalid':
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('fuelLogInvalidOdometer', language));
                    return true;
                case 'viewer':
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('viewerRestricted', language));
                    return true;
                case 'failed':
                    await this.client.sendText(teamId, channel, (0, i18n_1.t)('fuelLogFailed', language));
                    return true;
                case 'saved':
                    await this.client.sendText(teamId, channel, (0, bot_receipt_fuel_1.buildFuelSavedText)(result.offer, result.odometerKm, i18n_1.t, language));
                    return true;
            }
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleFuelOdometerInput error for ${channel}: ${error}`);
            return false;
        }
    }
    async handleDateCallback(shortId, userState) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            const raw = await this.redis.get(`slack:receipt:${shortId}`);
            if (!raw) {
                await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Expired.`);
                return;
            }
            await this.redis.del(`slack:awaiting_item_edit:${userState.slackUserId}`, awaitingFuelKey(userState.slackUserId));
            await this.redis.set(`slack:awaiting_date:${userState.slackUserId}`, shortId, 'EX', 600);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('sendDate', language));
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleDateCallback error for ${userState.channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async handleItemsCallback(shortId, userState) {
        const { slackTeamId: teamId, channel, language, slackUserId } = userState;
        try {
            await this.lockReceipt(shortId, userState, async () => {
                const raw = await this.redis.get(`slack:receipt:${shortId}`);
                if (!raw) {
                    await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('cancelled', language)} Expired.`);
                    return;
                }
                const data = JSON.parse(raw);
                data.items = (0, receipt_item_edit_1.seedItemGroups)(data.items, data.categorySplits ?? []);
                await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify(data), 'EX', 1800);
                await this.redis.del(`slack:awaiting_date:${slackUserId}`, awaitingFuelKey(slackUserId));
                await this.redis.set(`slack:awaiting_item_edit:${slackUserId}`, shortId, 'EX', 600);
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('itemEditHint', language));
                await this.sendItemEditView(shortId, data, userState);
            });
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleItemsCallback error for ${channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    async handleItemEditInput(text, userState) {
        const { slackTeamId: teamId, channel, language, slackUserId } = userState;
        try {
            const shortId = await this.redis.get(`slack:awaiting_item_edit:${slackUserId}`);
            if (!shortId)
                return false;
            const raw = await this.redis.get(`slack:receipt:${shortId}`);
            if (!raw) {
                await this.redis.del(`slack:awaiting_item_edit:${slackUserId}`);
                return false;
            }
            const command = (0, receipt_item_edit_1.parseItemEditCommand)(text);
            if (!command) {
                await this.client.sendText(teamId, channel, `${(0, i18n_1.t)('itemEditInvalid', language)}\n\n${(0, i18n_1.t)('itemEditHint', language)}`);
                return true;
            }
            let consumed = true;
            await this.lockReceipt(shortId, userState, async () => {
                if ((await this.redis.get(`slack:awaiting_item_edit:${slackUserId}`)) !== shortId) {
                    consumed = false;
                    return;
                }
                const fresh = await this.redis.get(`slack:receipt:${shortId}`);
                if (!fresh) {
                    consumed = false;
                    return;
                }
                const data = JSON.parse(fresh);
                const outcome = (0, receipt_item_edit_1.applyItemEditCommand)(data.items, data.amount, command);
                if (!outcome.ok) {
                    await this.client.sendText(teamId, channel, this.itemEditErrorText(outcome.error, command, language));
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
                await this.redis.set(`slack:receipt:${shortId}`, JSON.stringify(data), 'EX', 1800);
                await this.sendItemEditView(shortId, data, userState, (0, i18n_1.t)('itemsUpdated', language));
            });
            return consumed;
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleItemEditInput error for ${channel}: ${error}`);
            return false;
        }
    }
    async sendItemEditView(shortId, data, userState, header) {
        const { slackTeamId: teamId, channel, language } = userState;
        const block = (0, i18n_1.buildItemListBlock)(data.items, data.currencyCode, data.amount, language);
        const splitLine = (0, i18n_1.buildCategorySplitLine)(data.categorySplits ?? [], data.currencyCode, language);
        const body = [header, block, splitLine].filter(Boolean).join('\n\n');
        await this.client.sendButtons(teamId, channel, body, [
            { id: `receipt_add:${shortId}`, title: (0, i18n_1.t)('addExpense', language) },
            { id: `receipt_cancel:${shortId}`, title: (0, i18n_1.t)('cancel', language) },
        ]);
    }
    itemEditErrorText(error, command, language) {
        if (error === 'no_such_line') {
            const index = 'index' in command ? command.index : undefined;
            return (0, i18n_1.t)('itemEditNoSuchLine', language, { index: String(index ?? '') });
        }
        if (error === 'invalid_amount')
            return (0, i18n_1.t)('itemEditInvalidAmount', language);
        return (0, i18n_1.t)('itemEditEmptyDescription', language);
    }
    async handleReceiptCancelCallback(shortId, userState) {
        const { channel, language } = userState;
        const teamId = userState.slackTeamId;
        try {
            await this.lockReceipt(shortId, userState, async () => {
                await this.redis.del(`slack:receipt:${shortId}`);
                await this.clearPointer(userState, shortId);
                await this.redis.del(`slack:awaiting_date:${userState.slackUserId}`);
                await this.redis.del(`slack:awaiting_item_edit:${userState.slackUserId}`, awaitingFuelKey(userState.slackUserId));
                await this.client.sendText(teamId, channel, (0, i18n_1.t)('receiptCancelled', language));
            });
        }
        catch (error) {
            this.logger.error(`PhotoHandler.handleReceiptCancelCallback error for ${userState.channel}: ${error}`);
            await this.client.sendText(teamId, channel, (0, i18n_1.t)('somethingWrong', language));
        }
    }
    buildSummaryText(amount, currency, date, merchant, language) {
        let summary = `${(0, i18n_1.t)('receiptScanned', language)}\n*Amount:* ${amount} ${currency}`;
        if (date) {
            summary += `\n*Date:* ${date}`;
        }
        if (merchant) {
            summary += `\n*Vendor:* ${merchant}`;
        }
        return summary;
    }
};
exports.PhotoHandler = PhotoHandler;
exports.PhotoHandler = PhotoHandler = PhotoHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(8, (0, common_1.Inject)(types_1.SLACK_REDIS)),
    __param(10, (0, common_1.Optional)()),
    __param(11, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [ocr_service_1.OcrService,
        expenses_service_1.ExpensesService,
        usage_tracking_service_1.UsageTrackingService,
        categories_service_1.CategoriesService,
        shopping_list_service_1.ShoppingListService,
        slack_client_service_1.SlackClientService,
        chat_action_recorder_service_1.ChatActionRecorderService,
        slack_link_service_1.SlackLinkService,
        ioredis_1.default,
        cache_service_1.CacheService,
        receipt_duplicate_service_1.ReceiptDuplicateService,
        bot_receipt_fuel_1.BotReceiptFuelService])
], PhotoHandler);
//# sourceMappingURL=photo.handler.js.map