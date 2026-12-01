"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_rescan_service_1 = require("./receipt-rescan.service");
const flush = () => new Promise((r) => setImmediate(r));
function makeCache() {
    const store = new Map();
    return {
        store,
        get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
        set: jest.fn(async (k, v) => void store.set(k, v)),
        del: jest.fn(async (...ks) => ks.forEach((k) => store.delete(k))),
        setIfAbsent: jest.fn(async (k) => (store.has(k) ? false : (store.set(k, true), true))),
    };
}
function row(id, userId = 'u1', mime = 'image/jpeg') {
    return { id, accountId: 'a1', userId, receiptMimeType: mime, user: { email: `${userId}@x.pl` } };
}
function make(rows, outcome = () => 'contributed') {
    const prisma = {
        expense: {
            findMany: jest.fn().mockResolvedValue(rows),
            findUnique: jest.fn().mockResolvedValue({ receiptImage: Buffer.from('img'), receiptParts: [] }),
        },
    };
    const cache = makeCache();
    const ocr = {
        parseReceipt: jest.fn().mockResolvedValue({
            scanAttestation: 'tok',
            receiptItems: [{ canonicalName: 'Mleko', quantity: 0, totalPrice: 3.5 }],
        }),
        parseReceiptParts: jest.fn().mockResolvedValue({
            scanAttestation: 'tok',
            receiptItems: [{ canonicalName: 'Mleko', quantity: 1, totalPrice: 3.5 }],
        }),
    };
    const community = {
        contributeRescannedReceipt: jest.fn(async (_a, _u, id) => outcome(id)),
    };
    const svc = new receipt_rescan_service_1.ReceiptRescanService(prisma, cache, ocr, community);
    svc.logger = { warn: jest.fn(), log: jest.fn() };
    return { svc, prisma, cache, ocr, community };
}
describe('ReceiptRescanService', () => {
    it('rescan of a 3-part receipt calls parseReceiptParts with 3 parts, in order', async () => {
        const { svc, prisma, ocr, community } = make([row('e1')]);
        prisma.expense.findUnique.mockResolvedValue({
            receiptImage: Buffer.from('p1'),
            receiptParts: [
                { index: 2, image: Buffer.from('p2'), mimeType: 'image/jpeg' },
                { index: 3, image: Buffer.from('p3'), mimeType: 'image/png' },
            ],
        });
        await svc.start({});
        for (let i = 0; i < 5; i++)
            await flush();
        const select = prisma.expense.findUnique.mock.calls[0][0].select;
        expect(select.receiptParts.orderBy).toEqual({ index: 'asc' });
        expect(ocr.parseReceipt).not.toHaveBeenCalled();
        expect(ocr.parseReceiptParts).toHaveBeenCalledTimes(1);
        const [parts, userId, accountId] = ocr.parseReceiptParts.mock.calls[0];
        expect(parts).toEqual([
            { imageBase64: Buffer.from('p1').toString('base64'), mimeType: 'image/jpeg' },
            { imageBase64: Buffer.from('p2').toString('base64'), mimeType: 'image/jpeg' },
            { imageBase64: Buffer.from('p3').toString('base64'), mimeType: 'image/png' },
        ]);
        expect([userId, accountId]).toEqual(['u1', 'a1']);
        expect(community.contributeRescannedReceipt).toHaveBeenCalledWith('a1', 'u1', 'e1', 'tok', [
            { canonicalName: 'Mleko', quantity: 1, totalPrice: 3.5 },
        ]);
    });
    it('a single-image receipt is read exactly as before', async () => {
        const { svc, ocr } = make([row('e1')]);
        await svc.start({});
        for (let i = 0; i < 5; i++)
            await flush();
        expect(ocr.parseReceipt).toHaveBeenCalledTimes(1);
        expect(ocr.parseReceiptParts).not.toHaveBeenCalled();
    });
    it('only asks for recent, consenting, non-E2EE receipts and passes the OCR lines through', async () => {
        const { svc, prisma, community } = make([row('e1')]);
        await expect(svc.start({ emails: ['U1@x.pl'] })).resolves.toEqual({ started: true, candidates: 1 });
        await flush();
        const where = prisma.expense.findMany.mock.calls[0][0].where;
        expect(where.user.contributeCommunityPrices).toBe(true);
        expect(where.user.email.in).toEqual(['u1@x.pl']);
        expect(where.account).toEqual({ encryptionEnabled: false });
        expect(community.contributeRescannedReceipt).toHaveBeenCalledWith('a1', 'u1', 'e1', 'tok', [
            { canonicalName: 'Mleko', quantity: 1, totalPrice: 3.5 },
        ]);
    });
    it('dry run reads nothing', async () => {
        const { svc, ocr } = make([row('e1'), row('e2')]);
        await svc.start({ dryRun: true });
        await flush();
        expect(ocr.parseReceipt).not.toHaveBeenCalled();
        expect((await svc.lastReport())?.outcomes).toEqual({ candidate: 2 });
    });
    it('skips PDFs and stops paying for OCR once a user hits the daily cap', async () => {
        const rows = [row('pdf', 'u1', 'application/pdf'), ...Array.from({ length: 8 }, (_, i) => row(`e${i}`))];
        const { svc, ocr } = make(rows);
        await svc.start({});
        for (let i = 0; i < 20; i++)
            await flush();
        expect(ocr.parseReceipt).toHaveBeenCalledTimes(6);
        expect((await svc.lastReport())?.outcomes).toEqual({ not_image: 1, contributed: 6, deferred: 2 });
    });
    it('does not re-read a finished receipt on the next run, but retries a rate-limited one', async () => {
        const { svc, ocr } = make([row('done'), row('later')], (id) => (id === 'done' ? 'no_lines' : 'rate_limited'));
        await svc.start({});
        for (let i = 0; i < 10; i++)
            await flush();
        ocr.parseReceipt.mockClear();
        await svc.start({});
        for (let i = 0; i < 10; i++)
            await flush();
        expect(ocr.parseReceipt).toHaveBeenCalledTimes(1);
    });
    it('refuses a second concurrent run', async () => {
        const { svc, cache } = make([]);
        cache.store.set('cp:rescan:running', true);
        await expect(svc.start({})).resolves.toEqual({ started: false, alreadyRunning: true, candidates: 0 });
    });
});
//# sourceMappingURL=receipt-rescan.service.spec.js.map