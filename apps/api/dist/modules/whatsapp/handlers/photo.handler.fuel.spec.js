"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const photo_handler_1 = require("./photo.handler");
const bot_receipt_fuel_1 = require("../../../common/bot-receipt-fuel");
const i18n_1 = require("../helpers/i18n");
function makeFakeRedis() {
    const store = new Map();
    return {
        store,
        get: jest.fn(async (k) => store.get(k) ?? null),
        set: jest.fn(async (k, v) => {
            store.set(k, v);
            return 'OK';
        }),
        del: jest.fn(async (...keys) => keys.filter((k) => store.delete(k)).length),
    };
}
function cacheOver(redis) {
    const { store } = redis;
    return {
        get: jest.fn(async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null)),
        set: jest.fn(async (k, v) => {
            store.set(k, JSON.stringify(v));
        }),
        del: jest.fn(async (...keys) => {
            for (const k of keys)
                store.delete(k);
        }),
        setIfAbsent: jest.fn(async (k) => {
            if (store.has(k))
                return false;
            store.set(k, '1');
            return true;
        }),
    };
}
const FUEL = { litres: 40.5, pricePerLitre: 6.49, fuelType: 'diesel' };
const userState = {
    userId: 'user-1',
    accountId: 'acc-1',
    accountRole: 'editor',
    conversationId: null,
    currencyCode: 'PLN',
    language: 'en',
    waPhoneNumber: '48123456789',
};
const PHONE = userState.waPhoneNumber;
function pdfMessage() {
    return { from: PHONE, id: 'msg-1', timestamp: '0', type: 'document', document: { id: 'media-1', mime_type: 'application/pdf' } };
}
function setup(opts = {}) {
    const redis = makeFakeRedis();
    const cache = cacheOver(redis);
    const ocr = {
        parseReceipt: jest.fn(),
        parseReceiptPdf: jest.fn().mockResolvedValue({
            amount: 262.85,
            discountAmount: null,
            currencyCode: 'PLN',
            description: 'Orlen',
            categoryId: null,
            merchant: 'Orlen',
            date: '2026-11-18',
            confidence: 0.9,
            receiptItems: [{ description: 'ON', totalPrice: 262.85 }],
            location: null,
            fuel: opts.fuel === undefined ? FUEL : opts.fuel,
        }),
    };
    const expenses = { create: jest.fn().mockResolvedValue({ expense: { id: 'exp-1', amount: 262.85 } }) };
    const client = {
        downloadMedia: jest.fn().mockResolvedValue({ buffer: Buffer.from('pdf'), mimeType: 'application/pdf' }),
        sendText: jest.fn().mockResolvedValue(undefined),
        sendButtons: jest.fn().mockResolvedValue(undefined),
    };
    const vehicles = {
        findAll: jest.fn().mockResolvedValue([
            { id: 'veh-1', name: 'Octavia', fuelType: 'petrol' },
            { id: 'veh-2', name: 'Transit', fuelType: 'diesel' },
        ]),
        lastFuelVehicleId: jest.fn().mockResolvedValue(opts.lastUsed ?? null),
        upsertFuelLog: jest.fn().mockResolvedValue({ id: 'fl-1' }),
    };
    const prisma = { accountMember: { findFirst: jest.fn().mockResolvedValue({ role: 'editor' }) } };
    const handler = new photo_handler_1.PhotoHandler(ocr, expenses, { trackAiUsage: jest.fn().mockResolvedValue(undefined) }, { create: jest.fn() }, { reconcileWithReceipt: jest.fn().mockResolvedValue({ checkedLabels: [] }) }, client, { recordExternalWrite: jest.fn().mockResolvedValue(null) }, { updateConversationId: jest.fn() }, redis, cache, undefined, new bot_receipt_fuel_1.BotReceiptFuelService(vehicles, prisma, cache));
    return { handler, redis, client, vehicles, prisma };
}
async function scanAndSave(handler, client) {
    await handler.handleDocument(pdfMessage(), userState);
    const addId = client.sendButtons.mock.calls[0][2][0].id;
    await handler.handleReceiptAddCallback(addId.split('--')[1], userState);
    const call = client.sendButtons.mock.calls.find((c) => c[2][0].id.startsWith('fuel_log--'));
    return call ? { body: call[1], buttons: call[2] } : null;
}
describe('WhatsApp PhotoHandler — "Add to fuel log" (ABA-830)', () => {
    it('offers a short button (20-char cap) with the vehicle in the body and `--` callback ids', async () => {
        const { handler, client } = setup();
        const offer = await scanAndSave(handler, client);
        expect(offer).not.toBeNull();
        expect(offer.body).toContain('Transit');
        expect(offer.buttons[0].title).toBe((0, i18n_1.t)('fuelLogButtonShort', 'en'));
        expect(offer.buttons[0].title.length).toBeLessThanOrEqual(20);
        expect(offer.buttons[0].id).toMatch(/^fuel_log--[0-9a-f]{8}$/);
        expect(offer.buttons[1].id).toMatch(/^fuel_skip--[0-9a-f]{8}$/);
    });
    it('shows no button without a fuel block', async () => {
        const { handler, client } = setup({ fuel: null });
        expect(await scanAndSave(handler, client)).toBeNull();
    });
    it('button → typed odometer → fuel log for the saved expense; modes cleared', async () => {
        const { handler, client, redis, vehicles } = setup({ lastUsed: 'veh-1' });
        const offer = (await scanAndSave(handler, client));
        redis.store.set(`wa:awaiting_item_edit:${PHONE}`, 'r1');
        await handler.handleFuelLogCallback(offer.buttons[0].id.split('--')[1], userState);
        expect(redis.store.has(`wa:awaiting_item_edit:${PHONE}`)).toBe(false);
        expect(await handler.handleFuelOdometerInput('123 456', userState)).toBe(true);
        expect(vehicles.upsertFuelLog).toHaveBeenCalledWith('acc-1', 'veh-1', 'exp-1', {
            liters: 40.5,
            odometerKm: 123456,
            isFullTank: true,
        });
        expect(client.sendText).toHaveBeenLastCalledWith(PHONE, expect.stringContaining('123456 km'));
        expect(redis.store.has(`wa:awaiting_fuel_odo:${PHONE}`)).toBe(false);
        expect(await handler.handleFuelOdometerInput('5', userState)).toBe(false);
    });
    it('a chat message with no digit passes through to the chat', async () => {
        const { handler, client } = setup();
        const offer = (await scanAndSave(handler, client));
        await handler.handleFuelLogCallback(offer.buttons[0].id.split('--')[1], userState);
        expect(await handler.handleFuelOdometerInput('hello', userState)).toBe(false);
    });
    it('entering date edit clears an armed odometer prompt', async () => {
        const { handler, client, redis } = setup();
        const offer = (await scanAndSave(handler, client));
        await handler.handleFuelLogCallback(offer.buttons[0].id.split('--')[1], userState);
        await handler.handleDocument(pdfMessage(), userState);
        const latest = client.sendButtons.mock.calls.at(-1)[2];
        await handler.handleDateCallback(latest[0].id.split('--')[1], userState);
        expect(redis.store.has(`wa:awaiting_fuel_odo:${PHONE}`)).toBe(false);
    });
    it('a viewer is refused at the button', async () => {
        const { handler, client, prisma, vehicles } = setup();
        const offer = (await scanAndSave(handler, client));
        prisma.accountMember.findFirst.mockResolvedValue({ role: 'viewer' });
        await handler.handleFuelLogCallback(offer.buttons[0].id.split('--')[1], userState);
        expect(client.sendText).toHaveBeenLastCalledWith(PHONE, (0, i18n_1.t)('viewerRestricted', 'en'));
        expect(await handler.handleFuelOdometerInput('123456', userState)).toBe(false);
        expect(vehicles.upsertFuelLog).not.toHaveBeenCalled();
    });
    it('skip says so and the button then reports the offer as expired', async () => {
        const { handler, client } = setup();
        const offer = (await scanAndSave(handler, client));
        const offerId = offer.buttons[1].id.split('--')[1];
        await handler.handleFuelSkipCallback(offerId, userState);
        expect(client.sendText).toHaveBeenLastCalledWith(PHONE, (0, i18n_1.t)('fuelLogSkipped', 'en'));
        await handler.handleFuelLogCallback(offerId, userState);
        expect(client.sendText).toHaveBeenLastCalledWith(PHONE, (0, i18n_1.t)('fuelLogExpired', 'en'));
    });
});
//# sourceMappingURL=photo.handler.fuel.spec.js.map