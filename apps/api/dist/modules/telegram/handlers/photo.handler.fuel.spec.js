"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const photo_handler_1 = require("./photo.handler");
const bot_receipt_fuel_1 = require("../../../common/bot-receipt-fuel");
const i18n_1 = require("../helpers/i18n");
jest.mock('../helpers/download-file', () => ({
    downloadFile: jest.fn().mockResolvedValue(Buffer.from('pdf')),
}));
function makeCache() {
    const store = new Map();
    return {
        store,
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
const FUEL = { litres: 40.5, pricePerLitre: 6.49, fuelType: 'petrol' };
function receipt(fuel) {
    return {
        amount: 262.85,
        discountAmount: null,
        currencyCode: 'PLN',
        description: 'Orlen',
        categoryId: null,
        merchant: 'Orlen',
        date: '2026-11-18',
        confidence: 0.9,
        receiptItems: [{ description: 'PB95', totalPrice: 262.85 }],
        location: null,
        fuel,
    };
}
function makeCtx(text) {
    return {
        userState: { userId: 'user-1', accountId: 'acc-1', accountRole: 'editor', language: 'en' },
        from: { id: 123, language_code: 'en' },
        chat: { id: 123 },
        message: text !== undefined ? { text } : { document: { mime_type: 'application/pdf', file_id: 'F1' } },
        sendChatAction: jest.fn().mockResolvedValue(undefined),
        telegram: {
            getFileLink: jest.fn().mockResolvedValue({ href: 'https://t.example/file.pdf' }),
            deleteMessage: jest.fn().mockResolvedValue(undefined),
        },
        reply: jest.fn().mockResolvedValue({ message_id: 1 }),
        editMessageText: jest.fn().mockResolvedValue(undefined),
        answerCbQuery: jest.fn().mockResolvedValue(undefined),
    };
}
function setup(opts = {}) {
    const cache = makeCache();
    const ocr = { parseReceipt: jest.fn(), parseReceiptPdf: jest.fn().mockResolvedValue(receipt(opts.fuel === undefined ? FUEL : opts.fuel)) };
    const expenses = {
        create: jest.fn().mockResolvedValue({ expense: { id: 'exp-1', amount: 262.85, currencyCode: 'PLN', description: 'Orlen' } }),
    };
    const vehicles = {
        findAll: jest.fn().mockResolvedValue(opts.vehicles ?? [{ id: 'veh-1', name: 'Octavia', fuelType: 'petrol' }]),
        lastFuelVehicleId: jest.fn().mockResolvedValue(null),
        upsertFuelLog: jest.fn().mockResolvedValue({ id: 'fl-1' }),
    };
    const prisma = { accountMember: { findFirst: jest.fn().mockResolvedValue({ role: opts.role ?? 'editor' }) } };
    const fuel = new bot_receipt_fuel_1.BotReceiptFuelService(vehicles, prisma, cache);
    const handler = new photo_handler_1.PhotoHandler(ocr, expenses, { trackAiUsage: jest.fn().mockResolvedValue(undefined) }, { create: jest.fn() }, { reconcileWithReceipt: jest.fn().mockResolvedValue({ checkedLabels: [] }) }, cache, { recordExternalWrite: jest.fn().mockResolvedValue(null) }, { updateConversationId: jest.fn() }, undefined, fuel);
    return { handler, cache, vehicles, prisma };
}
async function scanAndSave(handler, ctx) {
    await handler.handleDocument(ctx);
    const cardKb = ctx.reply.mock.calls[0][1].reply_markup.inline_keyboard;
    const receiptId = cardKb[0][0].callback_data.split(':')[1];
    await handler.handleReceiptAddCallback(ctx, receiptId);
    const offerCall = ctx.reply.mock.calls.find((c) => c[1]?.reply_markup?.inline_keyboard?.[0]?.[0]?.callback_data?.startsWith('fuel_log:'));
    if (!offerCall)
        return null;
    return offerCall[1].reply_markup.inline_keyboard[0][0].callback_data.split(':')[1];
}
describe('Telegram PhotoHandler — "Add to fuel log" (ABA-830)', () => {
    it('offers the button with the vehicle name after a fuel receipt is saved', async () => {
        const { handler } = setup();
        const ctx = makeCtx();
        const offerId = await scanAndSave(handler, ctx);
        expect(offerId).toBeTruthy();
        const offerCall = ctx.reply.mock.calls.find((c) => String(c[0]).startsWith('⛽'));
        expect(offerCall[1].reply_markup.inline_keyboard[0][0].text).toBe('⛽ Add to fuel log (Octavia)');
        expect(offerCall[1].reply_markup.inline_keyboard[1][0].callback_data).toBe(`fuel_skip:${offerId}`);
    });
    it('shows no button without a fuel block, or when no vehicle resolves', async () => {
        for (const opts of [{ fuel: null }, { vehicles: [] }, {
                vehicles: [
                    { id: 'a', name: 'A', fuelType: 'petrol' },
                    { id: 'b', name: 'B', fuelType: 'petrol' },
                ],
            }]) {
            const { handler } = setup(opts);
            expect(await scanAndSave(handler, makeCtx())).toBeNull();
        }
    });
    it('button → typed odometer → fuel log written, then chat is free again', async () => {
        const { handler, vehicles, cache } = setup();
        const ctx = makeCtx();
        const offerId = (await scanAndSave(handler, ctx));
        await handler.handleFuelLogCallback(ctx, offerId);
        expect(ctx.reply).toHaveBeenLastCalledWith((0, i18n_1.t)('fuelLogAskOdometer', 'en', { vehicle: 'Octavia', litres: '40.5', price: '6.49 PLN' }), expect.anything());
        const input = makeCtx('123456');
        expect(await handler.handleFuelOdometerInput(input)).toBe(true);
        expect(vehicles.upsertFuelLog).toHaveBeenCalledWith('acc-1', 'veh-1', 'exp-1', {
            liters: 40.5,
            odometerKm: 123456,
            isFullTank: true,
        });
        expect(input.reply.mock.calls[0][0]).toContain('123456 km');
        expect([...cache.store.keys()].some((k) => k.startsWith('telegram:awaiting_fuel_odo:'))).toBe(false);
        expect(await handler.handleFuelOdometerInput(makeCtx('7'))).toBe(false);
    });
    it('arming the odometer prompt clears the item-edit and date modes (mutually exclusive)', async () => {
        const { handler, cache } = setup();
        const ctx = makeCtx();
        const offerId = (await scanAndSave(handler, ctx));
        cache.store.set('telegram:awaiting_item_edit:123', 'r1');
        cache.store.set('telegram:awaiting_date:123', 'r1');
        await handler.handleFuelLogCallback(ctx, offerId);
        expect(cache.store.has('telegram:awaiting_item_edit:123')).toBe(false);
        expect(cache.store.has('telegram:awaiting_date:123')).toBe(false);
        expect(cache.store.get('telegram:awaiting_fuel_odo:123')).toBe(offerId);
    });
    it('entering item-edit on a new receipt clears an armed odometer prompt', async () => {
        const { handler, cache } = setup();
        const ctx = makeCtx();
        const offerId = (await scanAndSave(handler, ctx));
        await handler.handleFuelLogCallback(ctx, offerId);
        const ctx2 = makeCtx();
        await handler.handleDocument(ctx2);
        const receiptId = ctx2.reply.mock.calls[0][1].reply_markup.inline_keyboard[0][0].callback_data.split(':')[1];
        await handler.handleItemsCallback(ctx2, receiptId);
        expect(cache.store.has('telegram:awaiting_fuel_odo:123')).toBe(false);
    });
    it('a chat message with no digit is not swallowed by the prompt', async () => {
        const { handler, vehicles } = setup();
        const ctx = makeCtx();
        await handler.handleFuelLogCallback(ctx, (await scanAndSave(handler, ctx)));
        expect(await handler.handleFuelOdometerInput(makeCtx('what did I spend on fuel?'))).toBe(false);
        expect(vehicles.upsertFuelLog).not.toHaveBeenCalled();
    });
    it('an invalid number asks again and keeps the prompt', async () => {
        const { handler, vehicles } = setup();
        const ctx = makeCtx();
        await handler.handleFuelLogCallback(ctx, (await scanAndSave(handler, ctx)));
        const bad = makeCtx('12.5');
        expect(await handler.handleFuelOdometerInput(bad)).toBe(true);
        expect(bad.reply).toHaveBeenCalledWith((0, i18n_1.t)('fuelLogInvalidOdometer', 'en'));
        expect(vehicles.upsertFuelLog).not.toHaveBeenCalled();
        expect(await handler.handleFuelOdometerInput(makeCtx('98765'))).toBe(true);
        expect(vehicles.upsertFuelLog).toHaveBeenCalledTimes(1);
    });
    it('a viewer cannot log a fill-up', async () => {
        const { handler, vehicles, prisma, cache } = setup();
        const ctx = makeCtx();
        const offerId = (await scanAndSave(handler, ctx));
        prisma.accountMember.findFirst.mockResolvedValue({ role: 'viewer' });
        await handler.handleFuelLogCallback(ctx, offerId);
        expect(ctx.reply).toHaveBeenLastCalledWith((0, i18n_1.t)('viewerRestricted', 'en'));
        expect(cache.store.has('telegram:awaiting_fuel_odo:123')).toBe(false);
        expect(vehicles.upsertFuelLog).not.toHaveBeenCalled();
    });
    it('skip drops the offer and says so', async () => {
        const { handler, cache } = setup();
        const ctx = makeCtx();
        const offerId = (await scanAndSave(handler, ctx));
        await handler.handleFuelSkipCallback(ctx, offerId);
        expect(ctx.editMessageText).toHaveBeenLastCalledWith((0, i18n_1.t)('fuelLogSkipped', 'en'));
        expect([...cache.store.keys()].some((k) => k.startsWith('telegram:fuel_offer:'))).toBe(false);
        await handler.handleFuelLogCallback(ctx, offerId);
        expect(ctx.reply).toHaveBeenLastCalledWith((0, i18n_1.t)('fuelLogExpired', 'en'));
    });
});
//# sourceMappingURL=photo.handler.fuel.spec.js.map