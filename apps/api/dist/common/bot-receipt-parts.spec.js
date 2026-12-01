"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const bot_receipt_parts_1 = require("./bot-receipt-parts");
function makeCache() {
    const store = new Map();
    return {
        store,
        get: jest.fn(async (key) => (store.has(key) ? JSON.parse(JSON.stringify(store.get(key))) : null)),
        set: jest.fn(async (key, value) => {
            store.set(key, value);
        }),
        del: jest.fn(async (...keys) => {
            for (const k of keys)
                store.delete(k);
        }),
        setIfAbsent: jest.fn(async (key) => {
            if (store.has(key))
                return false;
            store.set(key, 1);
            return true;
        }),
    };
}
const part = (s = 'aGVsbG8=') => ({ imageBase64: s, mimeType: 'image/jpeg' });
describe('bot-receipt-parts', () => {
    it('exposes the limits from the spec', () => {
        expect(bot_receipt_parts_1.MAX_BOT_PARTS).toBe(4);
        expect(bot_receipt_parts_1.MAX_BOT_PART_BYTES).toBe(1_572_864);
    });
    it('builds the pointer key per chat and user under the bot prefix', () => {
        expect((0, bot_receipt_parts_1.pendingPointerKey)('telegram', '-100', '42')).toBe('telegram:receipt-latest:-100:42');
    });
    it('appendPart writes back with cache.set and caps at 4', async () => {
        const cache = makeCache();
        cache.store.set('k', { amount: 1, parts: [part('MQ==')] });
        for (let i = 2; i <= 4; i++) {
            expect(await (0, bot_receipt_parts_1.appendPart)(cache, 'k', part(), 1800)).toBe('ok');
        }
        expect(cache.set).toHaveBeenCalledTimes(3);
        expect(cache.set).toHaveBeenLastCalledWith('k', expect.objectContaining({ amount: 1 }), 1800);
        const stored = cache.store.get('k');
        expect(stored.parts).toHaveLength(4);
        expect(stored.parts[0]).toEqual(part('MQ=='));
        expect(await (0, bot_receipt_parts_1.appendPart)(cache, 'k', part(), 1800)).toBe('full');
        expect(cache.store.get('k').parts).toHaveLength(4);
        expect(cache.set).toHaveBeenCalledTimes(3);
    });
    it('too_large over the byte cap', async () => {
        const cache = makeCache();
        cache.store.set('k', { parts: [part()] });
        const big = Buffer.alloc(bot_receipt_parts_1.MAX_BOT_PART_BYTES + 1).toString('base64');
        expect(await (0, bot_receipt_parts_1.appendPart)(cache, 'k', part(big), 1800)).toBe('too_large');
        expect(cache.set).not.toHaveBeenCalled();
        const exact = Buffer.alloc(bot_receipt_parts_1.MAX_BOT_PART_BYTES).toString('base64');
        expect(await (0, bot_receipt_parts_1.appendPart)(cache, 'k', part(exact), 1800)).toBe('ok');
    });
    it('expired when the receipt key is gone', async () => {
        const cache = makeCache();
        expect(await (0, bot_receipt_parts_1.appendPart)(cache, 'gone', part(), 1800)).toBe('expired');
        expect(cache.set).not.toHaveBeenCalled();
    });
});
describe('canBePart', () => {
    it('accepts allow-listed image types within the cap, case-insensitively', () => {
        expect((0, bot_receipt_parts_1.canBePart)('aGVsbG8=', 'image/jpeg')).toBe(true);
        expect((0, bot_receipt_parts_1.canBePart)('aGVsbG8=', 'IMAGE/PNG')).toBe(true);
    });
    it('refuses a PDF, a gif and anything over the byte cap', () => {
        expect((0, bot_receipt_parts_1.canBePart)('aGVsbG8=', 'application/pdf')).toBe(false);
        expect((0, bot_receipt_parts_1.canBePart)('aGVsbG8=', 'image/gif')).toBe(false);
        expect((0, bot_receipt_parts_1.canBePart)(Buffer.alloc(bot_receipt_parts_1.MAX_BOT_PART_BYTES + 1).toString('base64'), 'image/jpeg')).toBe(false);
    });
});
describe('withReceiptLock', () => {
    it('runs the work holding the lock and releases it afterwards', async () => {
        const cache = makeCache();
        const work = jest.fn(async () => {
            expect(cache.store.has('lock')).toBe(true);
        });
        expect(await (0, bot_receipt_parts_1.withReceiptLock)(cache, 'lock', work)).toBe(true);
        expect(work).toHaveBeenCalledTimes(1);
        expect(cache.setIfAbsent).toHaveBeenCalledWith('lock', 300);
        expect(cache.store.has('lock')).toBe(false);
    });
    it('runs nothing when the lock is held', async () => {
        const cache = makeCache();
        cache.store.set('lock', 1);
        const work = jest.fn();
        expect(await (0, bot_receipt_parts_1.withReceiptLock)(cache, 'lock', work)).toBe(false);
        expect(work).not.toHaveBeenCalled();
        expect(cache.store.has('lock')).toBe(true);
    });
    it('releases the lock when the work throws', async () => {
        const cache = makeCache();
        await expect((0, bot_receipt_parts_1.withReceiptLock)(cache, 'lock', async () => {
            throw new Error('boom');
        })).rejects.toThrow('boom');
        expect(cache.store.has('lock')).toBe(false);
    });
});
describe('continueReceiptWithPart', () => {
    const read = { amount: 99, fingerprint: 'fp' };
    function setup(parts = 1) {
        const cache = makeCache();
        cache.store.set('r', {
            userId: 'u',
            accountId: 'a',
            amount: 1,
            caption: 'cap',
            parts: Array.from({ length: parts }, (_, i) => part(Buffer.from(`p${i + 1}`).toString('base64'))),
        });
        const subscriptions = {
            trackAiUsage: jest.fn().mockResolvedValue(undefined),
            refundAiUsage: jest.fn().mockResolvedValue(undefined),
        };
        const ocr = { parseReceiptParts: jest.fn().mockResolvedValue(read) };
        const deps = { cache: cache, subscriptions: subscriptions, ocr: ocr };
        const args = {
            receiptKey: 'r',
            part: part('bmV3'),
            userId: 'u',
            accountId: 'a',
            ttlSec: 1800,
            onCharged: jest.fn().mockResolvedValue(undefined),
            onAppended: jest.fn().mockResolvedValue(undefined),
            apply: (current, receipt) => ({ ...current, amount: receipt.amount }),
        };
        return { cache, subscriptions, ocr, deps, args };
    }
    it('charges 2.0, reads all parts in one call and writes the result', async () => {
        const h = setup();
        const res = await (0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args);
        expect(res.status).toBe('ok');
        expect(h.subscriptions.trackAiUsage).toHaveBeenCalledWith('u', 'ocr', 2.0, 'a');
        expect(h.ocr.parseReceiptParts).toHaveBeenCalledTimes(1);
        expect(h.ocr.parseReceiptParts.mock.calls[0][0]).toHaveLength(2);
        expect(h.ocr.parseReceiptParts.mock.calls[0][3]).toBe('cap');
        expect(h.args.onCharged).toHaveBeenCalled();
        expect(h.args.onAppended).toHaveBeenCalled();
        const stored = h.cache.store.get('r');
        expect(stored.amount).toBe(99);
        expect(stored.parts).toHaveLength(2);
        expect(h.subscriptions.refundAiUsage).not.toHaveBeenCalled();
    });
    it('limit: nothing charged, nothing consumed', async () => {
        const h = setup();
        h.subscriptions.trackAiUsage.mockRejectedValueOnce(new common_1.ForbiddenException('limit'));
        expect(await (0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args)).toEqual({ status: 'limit' });
        expect(h.args.onCharged).not.toHaveBeenCalled();
        expect(h.cache.store.get('r').parts).toHaveLength(1);
    });
    it.each([
        ['full', 4, 'u'],
        ['expired', 1, 'someone-else'],
    ])('refuses (%s) and refunds', async (reason, parts, userId) => {
        const h = setup(parts);
        const res = await (0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, { ...h.args, userId: userId });
        expect(res).toEqual({ status: 'refused', reason });
        expect(h.subscriptions.refundAiUsage).toHaveBeenCalledTimes(1);
        expect(h.ocr.parseReceiptParts).not.toHaveBeenCalled();
    });
    it('unreadable: a BadRequest from the reader is refunded and rolled back', async () => {
        const h = setup();
        h.ocr.parseReceiptParts.mockRejectedValueOnce(new common_1.BadRequestException('parts_mime'));
        expect(await (0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args)).toEqual({ status: 'refused', reason: 'unreadable' });
        expect(h.subscriptions.refundAiUsage).toHaveBeenCalledTimes(1);
        expect(h.cache.store.get('r').parts).toHaveLength(1);
    });
    it('another model error rolls back and rethrows, unrefunded', async () => {
        const h = setup();
        h.ocr.parseReceiptParts.mockRejectedValueOnce(new Error('down'));
        await expect((0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args)).rejects.toThrow('down');
        expect(h.subscriptions.refundAiUsage).not.toHaveBeenCalled();
        expect(h.cache.store.get('r').parts).toHaveLength(1);
    });
    it('superseded: a receipt gone during the read is neither rewritten nor resurrected', async () => {
        const h = setup();
        h.ocr.parseReceiptParts.mockImplementationOnce(async () => {
            h.cache.store.delete('r');
            return read;
        });
        expect(await (0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args)).toEqual({ status: 'superseded' });
        expect(h.cache.store.has('r')).toBe(false);
    });
    it('a failed read does not resurrect a receipt that is gone', async () => {
        const h = setup();
        h.ocr.parseReceiptParts.mockImplementationOnce(async () => {
            h.cache.store.delete('r');
            throw new Error('down');
        });
        await expect((0, bot_receipt_parts_1.continueReceiptWithPart)(h.deps, h.args)).rejects.toThrow('down');
        expect(h.cache.store.has('r')).toBe(false);
    });
    it('maps each refusal to its shared message', () => {
        expect((0, bot_receipt_parts_1.partRefusalMessage)('full')).toEqual({ key: 'receiptPartsFull', params: { max: '4' } });
        expect((0, bot_receipt_parts_1.partRefusalMessage)('too_large').key).toBe('receiptPartTooLarge');
        expect((0, bot_receipt_parts_1.partRefusalMessage)('expired').key).toBe('scanRequestExpired');
        expect((0, bot_receipt_parts_1.partRefusalMessage)('unreadable').key).toBe('receiptScanFailed');
    });
});
//# sourceMappingURL=bot-receipt-parts.spec.js.map