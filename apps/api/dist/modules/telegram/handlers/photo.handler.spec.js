"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const photo_handler_1 = require("./photo.handler");
const i18n_1 = require("../helpers/i18n");
jest.mock('../helpers/download-file', () => ({
    downloadFile: jest.fn().mockResolvedValue(Buffer.from('pdf')),
}));
function makeCache() {
    const store = new Map();
    return {
        get: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
        set: jest.fn(async (key, value) => {
            store.set(key, value);
        }),
        del: jest.fn(async (...keys) => {
            for (const key of keys)
                store.delete(key);
        }),
        setIfAbsent: jest.fn(async (key) => {
            if (store.has(key))
                return false;
            store.set(key, 1);
            return true;
        }),
    };
}
function makeShoppingList() {
    return { reconcileWithReceipt: jest.fn().mockResolvedValue({ checkedLabels: [] }) };
}
function makeChatActionRecorder(impl) {
    return {
        recordExternalWrite: jest.fn(impl ?? ((params) => Promise.resolve(params.conversationId ?? 'conv-new'))),
    };
}
function makeLinkService() {
    return { updateConversationId: jest.fn().mockResolvedValue(undefined) };
}
const RECEIPT_LOCATION = { lat: 52.2297, lng: 21.0122, name: 'Sucha 31, Sucha' };
function baseReceipt(location) {
    return {
        amount: 42.5,
        discountAmount: null,
        currencyCode: 'PLN',
        description: 'Biedronka',
        categoryId: null,
        categorySuggestion: 'Groceries',
        merchant: 'Biedronka',
        date: '2026-07-07',
        confidence: 0.9,
        receiptItems: [],
        location,
    };
}
function makeCtx() {
    return {
        userState: { userId: 'user-1', accountId: 'acc-1', accountRole: 'editor', language: 'pl' },
        from: { id: 123, language_code: 'pl' },
        message: { document: { mime_type: 'application/pdf', file_id: 'F1' } },
        sendChatAction: jest.fn().mockResolvedValue(undefined),
        telegram: { getFileLink: jest.fn().mockResolvedValue({ href: 'https://t.example/file.pdf' }) },
        reply: jest.fn().mockResolvedValue(undefined),
        editMessageText: jest.fn().mockResolvedValue(undefined),
        answerCbQuery: jest.fn().mockResolvedValue(undefined),
    };
}
function receiptIdFromReply(ctx) {
    const kb = ctx.reply.mock.calls[0][1].reply_markup.inline_keyboard;
    const cb = kb[0][0].callback_data;
    return cb.split(':')[1];
}
describe('Telegram PhotoHandler — geocoded location wiring (ABA-310 bot photo geocode flag)', () => {
    function setup(location) {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue(baseReceipt(location)),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ id: 'exp-1' }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn() };
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), makeCache(), makeChatActionRecorder(), makeLinkService());
        return { handler, expenses };
    }
    it('carries the geocoded location from OCR through to expensesService.create', async () => {
        const { handler, expenses } = setup(RECEIPT_LOCATION);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(expenses.create).toHaveBeenCalledTimes(1);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.location).toEqual(RECEIPT_LOCATION);
    });
    it('omits location when the receipt had no geocodable address', async () => {
        const { handler, expenses } = setup(null);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(expenses.create).toHaveBeenCalledTimes(1);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.location).toBeUndefined();
    });
});
describe('Telegram buildCategorySplitLine (receipt category autosplit — bots report the split)', () => {
    it('returns an empty string for an empty splits array', () => {
        expect((0, i18n_1.buildCategorySplitLine)([], 'PLN', 'en')).toBe('');
    });
    it('lists each category name with its amount', () => {
        const line = (0, i18n_1.buildCategorySplitLine)([
            { categoryName: 'Groceries', amount: 180 },
            { categoryName: 'Alcohol', amount: 25 },
        ], 'PLN', 'en');
        expect(line).toContain('Groceries 180');
        expect(line).toContain('Alcohol 25');
    });
});
describe('Telegram PhotoHandler — receipt category splits reported to the bot (bots report the split)', () => {
    const SPLITS = [
        { categoryId: 'cat-groceries', categoryName: 'Groceries', amount: 180, percentage: 87.8, itemIndexes: [0, 1] },
        { categoryId: 'cat-alcohol', categoryName: 'Alcohol', amount: 25, percentage: 12.2, itemIndexes: [2] },
    ];
    function receiptWithSplits(categorySplits) {
        return { ...baseReceipt(null), categorySplits };
    }
    function setup(categorySplits) {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue(categorySplits === undefined ? baseReceipt(null) : receiptWithSplits(categorySplits)),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ id: 'exp-1' }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn() };
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), makeCache(), makeChatActionRecorder(), makeLinkService());
        return { handler, expenses };
    }
    it('passes the receipt category splits into the created expense', async () => {
        const { handler, expenses } = setup(SPLITS);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(expenses.create).toHaveBeenCalledTimes(1);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.splits).toEqual(SPLITS);
    });
    it('appends a split line to the reply', async () => {
        const { handler } = setup(SPLITS);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const summary = ctx.reply.mock.calls[0][0];
        expect(summary).toContain('Groceries 180');
        expect(summary).toContain('Alcohol 25');
    });
    it('HTML-escapes category names before they reach the parse_mode: HTML reply', async () => {
        const { handler } = setup([
            { categoryId: 'cat-hb', categoryName: 'Health & Beauty', amount: 50, percentage: 100, itemIndexes: [0] },
        ]);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const summary = ctx.reply.mock.calls[0][0];
        expect(summary).toContain('Health &amp; Beauty');
        expect(summary).not.toContain('Health & Beauty');
    });
    it('replies exactly as before when there is no split', async () => {
        const { handler: legacyHandler } = setup(undefined);
        const { handler: emptySplitHandler } = setup([]);
        const ctxLegacy = makeCtx();
        const ctxEmpty = makeCtx();
        await legacyHandler.handleDocument(ctxLegacy);
        await emptySplitHandler.handleDocument(ctxEmpty);
        expect(ctxEmpty.reply.mock.calls[0][0]).toEqual(ctxLegacy.reply.mock.calls[0][0]);
        const { handler: withSplitsHandler } = setup(SPLITS);
        const ctxWithSplits = makeCtx();
        await withSplitsHandler.handleDocument(ctxWithSplits);
        expect(ctxWithSplits.reply.mock.calls[0][0]).not.toEqual(ctxLegacy.reply.mock.calls[0][0]);
        const { handler: cbHandler, expenses } = setup([]);
        const ctxCb = makeCtx();
        await cbHandler.handleDocument(ctxCb);
        const receiptId = receiptIdFromReply(ctxCb);
        await cbHandler.handleReceiptAddCallback(ctxCb, receiptId);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.splits).toBeUndefined();
    });
    it('creates a category for a proposed group and passes the full resolved split set', async () => {
        const MIXED_SPLITS = [
            { categoryId: 'cat-groceries', categoryName: 'Groceries', amount: 20, percentage: 66.67, itemIndexes: [0] },
            { categoryId: null, categoryName: 'Chemia', amount: 10, percentage: 33.33, itemIndexes: [1] },
        ];
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue({ ...baseReceipt(null), amount: 30, categorySplits: MIXED_SPLITS }),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ id: 'exp-1' }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn().mockResolvedValue({ id: 'cat-chemia' }) };
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), makeCache(), makeChatActionRecorder(), makeLinkService());
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(categories.create).toHaveBeenCalledTimes(1);
        expect(categories.create).toHaveBeenCalledWith('acc-1', 'user-1', { name: 'Chemia', type: 'expense', icon: '🏷️' });
        expect(expenses.create).toHaveBeenCalledTimes(1);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.amount).toBe(30);
        expect(dto.splits).toEqual([
            { categoryId: 'cat-groceries', categoryName: 'Groceries', amount: 20, percentage: 66.67, itemIndexes: [0] },
            { categoryId: 'cat-chemia', categoryName: 'Chemia', amount: 10, percentage: 33.33, itemIndexes: [1] },
        ]);
    });
});
describe('Telegram PhotoHandler — line-item editing (ABA-482)', () => {
    const ITEMS = [
        { description: 'Bread', quantity: 1, unitPrice: 5.99, totalPrice: 5.99, categoryId: 'cat-food' },
        { description: 'Beer', quantity: 2, unitPrice: 3.0, totalPrice: 6.0, categoryId: 'cat-beer' },
    ];
    function setup() {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue({
                ...baseReceipt(null),
                amount: 11.99,
                receiptItems: ITEMS,
                categorySplits: [
                    { categoryId: 'cat-food', categoryName: 'Food', amount: 5.99, percentage: 50, itemIndexes: [0] },
                    { categoryId: 'cat-beer', categoryName: 'Beer', amount: 6.0, percentage: 50, itemIndexes: [1] },
                ],
            }),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ id: 'exp-1' }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn() };
        const cache = makeCache();
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), cache, makeChatActionRecorder(), makeLinkService());
        return { handler, expenses, cache };
    }
    async function enterEditMode(handler, ctx) {
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleItemsCallback(ctx, receiptId);
        return receiptId;
    }
    const withText = (ctx, text) => ({ ...ctx, message: { text } });
    it('ignores text when the user is not editing items, so the chat handler still gets it', async () => {
        const { handler } = setup();
        const ctx = makeCtx();
        await expect(handler.handleItemEditInput(withText(ctx, '2 = 14,69'))).resolves.toBe(false);
    });
    it('carries a corrected line price through to the created expense', async () => {
        const { handler, expenses } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await expect(handler.handleItemEditInput(withText(ctx, '2 = 14,69'))).resolves.toBe(true);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.items[1].totalPrice).toBe(14.69);
        expect(dto.items[1].unitPrice).toBe(7.35);
    });
    it('carries a corrected receipt total through to the created expense', async () => {
        const { handler, expenses } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleItemEditInput(withText(ctx, '= 233,98'));
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(expenses.create.mock.calls[0][2].amount).toBe(233.98);
    });
    it('drops a removed line from the created expense', async () => {
        const { handler, expenses } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleItemEditInput(withText(ctx, '1 -'));
        await handler.handleReceiptAddCallback(ctx, receiptId);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.items.map((i) => i.description)).toEqual(['Beer']);
    });
    it('recomputes the category split from the corrected lines', async () => {
        const { handler, expenses } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleItemEditInput(withText(ctx, '2 = 14,69'));
        await handler.handleItemEditInput(withText(ctx, '= 20,68'));
        await handler.handleReceiptAddCallback(ctx, receiptId);
        const dto = expenses.create.mock.calls[0][2];
        const byId = (id) => dto.splits.find((s) => s.categoryId === id);
        expect(byId('cat-beer').amount).toBe(14.69);
        expect(byId('cat-food').amount).toBe(5.99);
    });
    it('answers an unparseable message and stays in edit mode', async () => {
        const { handler } = setup();
        const ctx = makeCtx();
        await enterEditMode(handler, ctx);
        await expect(handler.handleItemEditInput(withText(ctx, 'what?'))).resolves.toBe(true);
        await expect(handler.handleItemEditInput(withText(ctx, '1 -'))).resolves.toBe(true);
    });
    it('reports a line number that is not on the receipt', async () => {
        const { handler, expenses } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleItemEditInput(withText(ctx, '9 = 5,00'));
        await handler.handleReceiptAddCallback(ctx, receiptId);
        const dto = expenses.create.mock.calls[0][2];
        expect(dto.items).toHaveLength(2);
    });
    it('leaves edit mode once the expense is confirmed', async () => {
        const { handler } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        await expect(handler.handleItemEditInput(withText(ctx, '1 -'))).resolves.toBe(false);
    });
    it('leaves edit mode when the receipt is cancelled', async () => {
        const { handler } = setup();
        const ctx = makeCtx();
        const receiptId = await enterEditMode(handler, ctx);
        await handler.handleReceiptCancelCallback(ctx, receiptId);
        await expect(handler.handleItemEditInput(withText(ctx, '1 -'))).resolves.toBe(false);
    });
    it('cancels a pending date prompt when stepping into item editing', async () => {
        const { handler, cache } = setup();
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleDateCallback(ctx, receiptId);
        await handler.handleItemsCallback(ctx, receiptId);
        expect(await cache.get('telegram:awaiting_date:123')).toBeNull();
    });
});
describe('Telegram PhotoHandler — records the write for chat undo (ABA-599)', () => {
    const CREATED_EXPENSE = {
        id: 'exp-99',
        amount: 42.5,
        currencyCode: 'PLN',
        description: 'Biedronka',
        category: { name: 'Groceries' },
        date: '2026-07-07',
    };
    function setup(recorderImpl) {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue(baseReceipt(null)),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ expense: CREATED_EXPENSE, isNew: true }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn() };
        const chatActionRecorder = makeChatActionRecorder(recorderImpl);
        const linkService = makeLinkService();
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), makeCache(), chatActionRecorder, linkService);
        return { handler, expenses, chatActionRecorder, linkService };
    }
    const flush = () => new Promise((resolve) => setImmediate(resolve));
    it('records the created expense as undoable, using the created row id', async () => {
        const { handler, chatActionRecorder } = setup();
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(chatActionRecorder.recordExternalWrite).toHaveBeenCalledWith(expect.objectContaining({
            userId: 'user-1',
            accountId: 'acc-1',
            actionType: 'create_expense',
            resultData: expect.objectContaining({
                id: 'exp-99',
                amount: 42.5,
                currencyCode: 'PLN',
                category: 'Groceries',
            }),
        }));
    });
    it('never affects the success reply, even when recording rejects', async () => {
        const { handler } = setup(() => Promise.reject(new Error('boom')));
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        await flush();
        expect(ctx.editMessageText).toHaveBeenCalledTimes(1);
        expect(ctx.editMessageText.mock.calls[0][0]).toContain('Expense created');
    });
    it('persists the new conversation id back onto the link when the recorder created one', async () => {
        const { handler, linkService } = setup(() => Promise.resolve('conv-brand-new'));
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        await flush();
        expect(linkService.updateConversationId).toHaveBeenCalledWith('123', 'conv-brand-new');
    });
});
describe('Telegram PhotoHandler — same-file duplicate warning (ABA-603)', () => {
    const DUPLICATE_MATCH = {
        kind: 'exact',
        expenseId: 'exp-old',
        clientId: 'client-old',
        merchant: 'Biedronka',
        description: null,
        amount: 42.5,
        currencyCode: 'PLN',
        date: '2026-07-01T00:00:00.000Z',
    };
    const STAGE2_MATCH = {
        kind: 'likely',
        expenseId: 'exp-older',
        clientId: 'client-older',
        merchant: 'Duplicate Shop',
        description: null,
        amount: 42.5,
        currencyCode: 'PLN',
        date: '2026-07-06T00:00:00.000Z',
    };
    function scanIdFromReply(ctx, callIndex = 0) {
        const kb = ctx.reply.mock.calls[callIndex][1].reply_markup.inline_keyboard;
        const cb = kb[0][0].callback_data;
        return cb.split(':')[1];
    }
    function setup(duplicate, receiptOverrides = {}) {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue({ ...baseReceipt(null), ...receiptOverrides }),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ id: 'exp-1' }) };
        const subs = { trackAiUsage: jest.fn().mockResolvedValue(undefined) };
        const categories = { create: jest.fn() };
        const cache = makeCache();
        const receiptDuplicates = { findByFingerprint: jest.fn().mockResolvedValue(duplicate) };
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, subs, categories, makeShoppingList(), cache, makeChatActionRecorder(), makeLinkService(), receiptDuplicates);
        return { handler, ocr, expenses, subs, cache, receiptDuplicates };
    }
    it('warns instead of scanning when the fingerprint already matches a saved expense', async () => {
        const { handler, ocr, subs, cache } = setup(DUPLICATE_MATCH);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        expect(subs.trackAiUsage).not.toHaveBeenCalled();
        expect(ocr.parseReceiptPdf).not.toHaveBeenCalled();
        expect(ctx.reply).toHaveBeenCalledTimes(1);
        const [text] = ctx.reply.mock.calls[0];
        expect(text).toContain('Biedronka');
        const setKeys = cache.set.mock.calls.map((c) => c[0]);
        expect(setKeys.some((k) => k.startsWith('telegram:dupscan:'))).toBe(true);
    });
    it('runs the scan normally when there is no fingerprint match', async () => {
        const { handler, ocr, subs } = setup(null);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        expect(subs.trackAiUsage).toHaveBeenCalledTimes(1);
        expect(ocr.parseReceiptPdf).toHaveBeenCalledTimes(1);
    });
    it('"Scan anyway" runs OCR on the parked scan', async () => {
        const { handler, ocr, subs } = setup(DUPLICATE_MATCH);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const scanId = scanIdFromReply(ctx);
        await handler.handleRescanCallback(ctx, scanId);
        expect(subs.trackAiUsage).toHaveBeenCalledTimes(1);
        expect(ocr.parseReceiptPdf).toHaveBeenCalledTimes(1);
        expect(ctx.reply).toHaveBeenCalledTimes(2);
    });
    it('reports the request expired when "Scan anyway" is tapped after the parked scan is gone', async () => {
        const { handler } = setup(DUPLICATE_MATCH);
        const ctx = makeCtx();
        await handler.handleRescanCallback(ctx, 'not-a-real-scan-id');
        expect(ctx.answerCbQuery).toHaveBeenCalledWith((0, i18n_1.t)('scanRequestExpired', 'pl'));
    });
    it('cancelling the duplicate warning discards the parked scan', async () => {
        const { handler, ocr, cache } = setup(DUPLICATE_MATCH);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const scanId = scanIdFromReply(ctx);
        await handler.handleRescanCancelCallback(ctx, scanId);
        expect(await cache.get(`telegram:dupscan:${scanId}`)).toBeNull();
        await handler.handleRescanCallback(ctx, scanId);
        expect(ocr.parseReceiptPdf).not.toHaveBeenCalled();
    });
    it('adds the stage-2 warning line to the preview when OCR itself reports a possible duplicate', async () => {
        const { handler } = setup(null, { possibleDuplicate: STAGE2_MATCH });
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const summary = ctx.reply.mock.calls[0][0];
        expect(summary).toContain('Duplicate Shop');
    });
    it('replies exactly as before when OCR reports no possible duplicate', async () => {
        const { handler } = setup(null, { possibleDuplicate: null });
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const summary = ctx.reply.mock.calls[0][0];
        expect(summary).not.toContain('Duplicate Shop');
    });
});
const DUP_MATCH = { kind: 'likely', expenseId: 'manual-srv', clientId: 'manual-cli', merchant: null, description: 'Netto', amount: 42.5, currencyCode: 'PLN', date: '2026-07-07T12:00:00.000Z', source: 'manual' };
describe('Telegram PhotoHandler — merge into a matching expense (ABA-744)', () => {
    function setup(possibleDuplicate) {
        const ocr = {
            parseReceipt: jest.fn(),
            parseReceiptPdf: jest.fn().mockResolvedValue({ ...baseReceipt(null), possibleDuplicate }),
        };
        const expenses = { create: jest.fn().mockResolvedValue({ expense: { id: 'exp-1' } }) };
        const handler = new photo_handler_1.PhotoHandler(ocr, expenses, { trackAiUsage: jest.fn().mockResolvedValue(undefined) }, { create: jest.fn() }, makeShoppingList(), makeCache(), makeChatActionRecorder(), makeLinkService());
        return { handler, expenses };
    }
    it('asks before saving, then passes the matching id only when the user merges', async () => {
        const { handler, expenses } = setup(DUP_MATCH);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        const receiptId = receiptIdFromReply(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptId);
        expect(expenses.create).not.toHaveBeenCalled();
        const kb = ctx.reply.mock.calls[1][1].reply_markup.inline_keyboard;
        expect(kb.map((row) => row[0].callback_data)).toEqual([
            `receipt_merge:${receiptId}`,
            `receipt_keep:${receiptId}`,
            `receipt_cancel:${receiptId}`,
        ]);
        await handler.handleReceiptAddCallback(ctx, receiptId, 'merge');
        expect(expenses.create.mock.calls[0][2].mergeWithExpenseId).toBe('manual-srv');
        expect(ctx.editMessageText.mock.calls[0][0]).toContain('Netto');
    });
    it('keeps both when asked to', async () => {
        const { handler, expenses } = setup(DUP_MATCH);
        const ctx = makeCtx();
        await handler.handleDocument(ctx);
        await handler.handleReceiptAddCallback(ctx, receiptIdFromReply(ctx), 'keep');
        expect(expenses.create.mock.calls[0][2].mergeWithExpenseId).toBeUndefined();
    });
    it('never offers a merge for an exact re-upload or another receipt', async () => {
        for (const dup of [{ ...DUP_MATCH, kind: 'exact' }, { ...DUP_MATCH, source: 'ocr' }]) {
            const { handler, expenses } = setup(dup);
            const ctx = makeCtx();
            await handler.handleDocument(ctx);
            await handler.handleReceiptAddCallback(ctx, receiptIdFromReply(ctx));
            expect(expenses.create).toHaveBeenCalledTimes(1);
            expect(expenses.create.mock.calls[0][2].mergeWithExpenseId).toBeUndefined();
        }
    });
});
//# sourceMappingURL=photo.handler.spec.js.map