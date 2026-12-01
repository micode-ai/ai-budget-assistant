"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const throttler_1 = require("@nestjs/throttler");
const common_1 = require("@nestjs/common");
const guest_controller_1 = require("./guest.controller");
const receipt_split_guest_service_1 = require("./receipt-split-guest.service");
const guest_page_1 = require("./helpers/guest-page");
const guest_page_i18n_1 = require("./helpers/guest-page-i18n");
const users_service_1 = require("../users/users.service");
const participantFixture = {
    id: 'p-1',
    expenseId: 'exp-1',
    name: 'Alice',
    amount: '25.50',
    currencyCode: 'USD',
    itemIds: ['item-1'],
    openedAt: null,
    claimedAt: null,
    settledAt: null,
    cancelledAt: null,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 10),
    token: 'a'.repeat(32),
    expense: {
        merchant: 'Test Diner',
        date: new Date('2026-07-20'),
        userId: 'payer-1',
        paidByUserId: 'payer-1',
        accountId: 'acc-1',
        items: [
            { id: 'item-1', description: 'Burger', totalPrice: '15.00' },
            { id: 'item-2', description: 'Fries', totalPrice: '5.00' },
        ],
    },
};
function buildController(opts = {}) {
    const participant = opts.participant ?? participantFixture;
    const prisma = {
        receiptSplitParticipant: {
            findUnique: jest.fn().mockResolvedValue(participant),
            update: jest.fn().mockResolvedValue(undefined),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            findMany: jest.fn().mockResolvedValue(opts.roster ?? [{ itemIds: participant.itemIds }]),
        },
        receiptSplitFlag: {
            findMany: jest.fn().mockResolvedValue([]),
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: 'flag-1' }),
            update: jest.fn().mockResolvedValue(undefined),
        },
        user: {
            findUnique: jest.fn().mockResolvedValue(opts.payerUser ?? { name: 'Payer Pat', paymentMethod: 'revolut', paymentHandle: 'payerpat' }),
        },
        accountMember: {
            findFirst: jest.fn().mockResolvedValue(opts.member ?? null),
        },
        expense: {
            findFirst: jest.fn(async (args) => {
                const image = opts.receiptImage ?? null;
                if (args?.where?.receiptImage?.not === null) {
                    return image ? { id: 'exp-1' } : null;
                }
                return { receiptImage: image, receiptMimeType: opts.receiptMimeType ?? null };
            }),
        },
    };
    const notificationsService = {
        sendToUser: jest.fn().mockResolvedValue(true),
    };
    const controller = new guest_controller_1.GuestController(new receipt_split_guest_service_1.ReceiptSplitGuestService(prisma, notificationsService));
    return { controller, prisma, notificationsService };
}
describe('GuestController.guestPage', () => {
    it('needs no authentication — resolves from a bare request object with no user/JWT context', async () => {
        const { controller } = buildController();
        const html = await controller.guestPage(participantFixture.token, {});
        expect(typeof html).toBe('string');
        expect(html.length).toBeGreaterThan(0);
    });
    it('answers an unknown token and an expired token identically', async () => {
        const { controller, prisma } = buildController();
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
        const unknown = await controller.guestPage('0'.repeat(32), {});
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue({
            ...participantFixture,
            expiresAt: new Date('2000-01-01'),
        });
        const expired = await controller.guestPage('1'.repeat(32), {});
        expect(expired).toBe(unknown);
    });
    it('answers a cancelled token identically to an unknown token too', async () => {
        const { controller, prisma } = buildController();
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
        const unknown = await controller.guestPage('2'.repeat(32), {});
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue({
            ...participantFixture,
            cancelledAt: new Date(),
        });
        const cancelled = await controller.guestPage('3'.repeat(32), {});
        expect(cancelled).toBe(unknown);
    });
    it('costs exactly the same number of Prisma calls for an unknown, an expired, and a cancelled token', async () => {
        function countPrismaCalls(prisma) {
            let total = 0;
            for (const model of Object.values(prisma)) {
                for (const fn of Object.values(model)) {
                    if (jest.isMockFunction(fn))
                        total += fn.mock.calls.length;
                }
            }
            return total;
        }
        const { controller: unknownCtrl, prisma: unknownPrisma } = buildController();
        unknownPrisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
        await unknownCtrl.guestPage('4'.repeat(32), {});
        const unknownCalls = countPrismaCalls(unknownPrisma);
        const { controller: expiredCtrl, prisma: expiredPrisma } = buildController();
        expiredPrisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue({
            ...participantFixture,
            expiresAt: new Date('2000-01-01'),
        });
        await expiredCtrl.guestPage('5'.repeat(32), {});
        const expiredCalls = countPrismaCalls(expiredPrisma);
        const { controller: cancelledCtrl, prisma: cancelledPrisma } = buildController();
        cancelledPrisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue({
            ...participantFixture,
            cancelledAt: new Date(),
        });
        await cancelledCtrl.guestPage('6'.repeat(32), {});
        const cancelledCalls = countPrismaCalls(cancelledPrisma);
        expect(unknownCalls).toBe(1);
        expect(expiredCalls).toBe(unknownCalls);
        expect(cancelledCalls).toBe(unknownCalls);
    });
    it("includes only the guest's own amount and own items, and never the accountId or another participant's line item", async () => {
        const { controller } = buildController();
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).toContain('25.50');
        expect(html).toContain('Burger');
        expect(html).not.toContain('Fries');
        expect(html).not.toContain('acc-1');
    });
    describe('a line several people claimed', () => {
        const sharedFixture = {
            ...participantFixture,
            amount: '20.00',
            itemIds: ['wine'],
            expense: {
                ...participantFixture.expense,
                items: [{ id: 'wine', description: 'Wine', totalPrice: '60.00' }],
            },
        };
        const roster = [{ itemIds: ['wine'] }, { itemIds: ['wine'] }, { itemIds: ['wine'] }];
        it("shows the guest's own share of the line, not the line's full price", async () => {
            const { controller } = buildController({ participant: sharedFixture, roster });
            const html = await controller.guestPage(sharedFixture.token, {});
            expect(html).toContain('>20.00<');
            expect(html).not.toContain('>60.00<');
        });
        it('marks the line as shared so the smaller number is explained', async () => {
            const { controller } = buildController({ participant: sharedFixture, roster });
            const html = await controller.guestPage(sharedFixture.token, {});
            expect(html).toContain('split 3 ways');
        });
        it('marks nothing when the guest is the only claimant', async () => {
            const { controller } = buildController();
            const html = await controller.guestPage(participantFixture.token, {});
            expect(html).not.toContain('split 1 ways');
            expect(html).not.toContain('class="shared"');
        });
        it('says "your 60%" instead of "split 2 ways" when the payer set the share by hand', async () => {
            const handSplit = {
                ...participantFixture,
                amount: '9.59',
                itemIds: ['chicken'],
                itemShareBp: { chicken: 6000 },
                expense: {
                    ...participantFixture.expense,
                    items: [{ id: 'chicken', description: 'Chicken', totalPrice: '15.99' }],
                },
            };
            const { controller } = buildController({
                participant: handSplit,
                roster: [{ itemIds: ['chicken'] }, { itemIds: ['chicken'] }],
            });
            const html = await controller.guestPage(handSplit.token, {});
            expect(html).toContain('your 60%');
            expect(html).not.toContain('split 2 ways');
            expect(html).toContain('>9.59<');
            expect(html).not.toContain('>15.99<');
        });
        it('keeps the lines adding up to the total after a discount shrank it', async () => {
            const discounted = {
                ...participantFixture,
                amount: '21.44',
                itemIds: ['legs', 'halves'],
                expense: {
                    ...participantFixture.expense,
                    items: [
                        { id: 'legs', description: 'Legs', totalPrice: '13.25' },
                        { id: 'halves', description: 'Halves', totalPrice: '15.99' },
                    ],
                },
            };
            const { controller } = buildController({
                participant: discounted,
                roster: [{ itemIds: ['legs', 'halves'] }],
            });
            const html = await controller.guestPage(discounted.token, {});
            expect(html).not.toContain('>13.25<');
            expect(html).not.toContain('>15.99<');
            expect(html).toContain('9.72');
            expect(html).toContain('11.72');
        });
        it('counts a duplicated id inside one roster row only once', async () => {
            const { controller } = buildController({
                participant: sharedFixture,
                roster: [{ itemIds: ['wine', 'wine'] }, { itemIds: ['wine'] }, { itemIds: ['wine'] }],
            });
            const html = await controller.guestPage(sharedFixture.token, {});
            expect(html).toContain('split 3 ways');
        });
        it('reads only itemIds off the other participants, never their names or amounts', async () => {
            const { controller, prisma } = buildController({ participant: sharedFixture, roster });
            await controller.guestPage(sharedFixture.token, {});
            expect(prisma.receiptSplitParticipant.findMany).toHaveBeenCalledWith({
                where: { expenseId: 'exp-1', cancelledAt: null },
                select: { itemIds: true },
            });
        });
        it('renders line amounts that add up to the total the guest is asked to pay', async () => {
            const { controller } = buildController({
                participant: {
                    ...participantFixture,
                    amount: '0.05',
                    itemIds: ['a', 'b'],
                    expense: {
                        ...participantFixture.expense,
                        items: [
                            { id: 'a', description: 'Tea', totalPrice: '0.05' },
                            { id: 'b', description: 'Mint', totalPrice: '0.05' },
                        ],
                    },
                },
                roster: [{ itemIds: ['a', 'b'] }, { itemIds: ['a', 'b'] }],
            });
            const html = await controller.guestPage(participantFixture.token, {});
            const lineAmounts = [...html.matchAll(/<span>(\d+\.\d{2})<\/span><\/div>/g)].map((m) => Math.round(Number(m[1]) * 100));
            expect(lineAmounts.reduce((a, b) => a + b, 0)).toBe(5);
        });
    });
    describe('the receipt behind a guest link', () => {
        const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
        it('links to the receipt on the page when the expense has one', async () => {
            const { controller } = buildController({ receiptImage: jpeg });
            const html = await controller.guestPage(participantFixture.token, {});
            expect(html).toContain(`href="/s/${participantFixture.token}/receipt"`);
        });
        it('shows no link when the expense has no scan', async () => {
            const { controller } = buildController();
            const html = await controller.guestPage(participantFixture.token, {});
            expect(html).not.toContain('/receipt"');
        });
        it('never loads the image bytes just to render the page', async () => {
            const { controller, prisma } = buildController({ receiptImage: jpeg });
            await controller.guestPage(participantFixture.token, {});
            const selects = prisma.expense.findFirst.mock.calls.map((call) => call[0].select);
            expect(selects).toEqual([{ id: true }]);
        });
        it('serves the bytes to a valid token', async () => {
            const { controller } = buildController({ receiptImage: jpeg });
            const file = await controller.guestReceipt(participantFixture.token);
            expect(file.getStream).toBeDefined();
            expect(file.options.type).toBe('image/jpeg');
        });
        it('types the response from the bytes, never from the stored mime type', async () => {
            const { controller } = buildController({ receiptImage: jpeg, receiptMimeType: 'text/html' });
            const file = await controller.guestReceipt(participantFixture.token);
            expect(file.options.type).toBe('image/jpeg');
        });
        it('refuses bytes it cannot identify, even with a plausible stored mime type', async () => {
            const { controller } = buildController({
                receiptImage: Buffer.from('<html><script>alert(1)</script></html>', 'ascii'),
                receiptMimeType: 'image/jpeg',
            });
            await expect(controller.guestReceipt(participantFixture.token)).rejects.toThrow(common_1.NotFoundException);
        });
        it('serves a PDF receipt', async () => {
            const { controller } = buildController({ receiptImage: Buffer.from('%PDF-1.4\n', 'ascii') });
            const file = await controller.guestReceipt(participantFixture.token);
            expect(file.options.type).toBe('application/pdf');
        });
        it('404s on an unknown token', async () => {
            const { controller, prisma } = buildController({ receiptImage: jpeg });
            prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
            await expect(controller.guestReceipt('0'.repeat(32))).rejects.toThrow(common_1.NotFoundException);
        });
        it.each([
            ['cancelled', { ...participantFixture, cancelledAt: new Date() }],
            ['expired', { ...participantFixture, expiresAt: new Date(Date.now() - 1000) }],
        ])('404s on a %s token', async (_label, participant) => {
            const { controller } = buildController({ participant, receiptImage: jpeg });
            await expect(controller.guestReceipt(participantFixture.token)).rejects.toThrow(common_1.NotFoundException);
        });
        it('404s a valid token whose expense has no scan, the same as an unknown one', async () => {
            const { controller } = buildController();
            await expect(controller.guestReceipt(participantFixture.token)).rejects.toThrow(common_1.NotFoundException);
        });
        it('never reads the bytes for a token it has already rejected', async () => {
            const { controller, prisma } = buildController({
                participant: { ...participantFixture, cancelledAt: new Date() },
                receiptImage: jpeg,
            });
            await expect(controller.guestReceipt(participantFixture.token)).rejects.toThrow(common_1.NotFoundException);
            expect(prisma.expense.findFirst).not.toHaveBeenCalled();
        });
    });
    it('escapes a participant name containing <script>', async () => {
        const { controller } = buildController({
            participant: { ...participantFixture, name: '<script>alert(1)</script>' },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).not.toContain('<script>alert(1)</script>');
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });
    it('escapes the merchant name and the payer name too, not just the guest name', async () => {
        const { controller } = buildController({
            participant: {
                ...participantFixture,
                expense: { ...participantFixture.expense, merchant: '<img src=x onerror=alert(1)>' },
            },
            payerUser: { name: '<b>Payer</b>', paymentMethod: null, paymentHandle: null },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).not.toContain('<img src=x onerror=alert(1)>');
        expect(html).not.toContain('<b>Payer</b>');
    });
    it('stamps openedAt on the first view and does not re-stamp it on a later view', async () => {
        const { controller: firstView, prisma: firstPrisma } = buildController({
            participant: { ...participantFixture, openedAt: null },
        });
        await firstView.guestPage(participantFixture.token, {});
        expect(firstPrisma.receiptSplitParticipant.update).toHaveBeenCalledTimes(1);
        expect(firstPrisma.receiptSplitParticipant.update).toHaveBeenCalledWith({
            where: { id: participantFixture.id },
            data: { openedAt: expect.any(Date) },
        });
        const { controller: laterView, prisma: laterPrisma } = buildController({
            participant: { ...participantFixture, openedAt: new Date('2026-01-01') },
        });
        await laterView.guestPage(participantFixture.token, {});
        expect(laterPrisma.receiptSplitParticipant.update).not.toHaveBeenCalled();
    });
    it('resolves the language from ?lang= first, then Accept-Language, else English', async () => {
        const { controller: plController } = buildController();
        const htmlPl = await plController.guestPage(participantFixture.token, {
            query: { lang: 'pl' },
            headers: {},
        });
        expect(htmlPl).toContain('zapłacił');
        const { controller: deController } = buildController();
        const htmlDe = await deController.guestPage(participantFixture.token, {
            query: {},
            headers: { 'accept-language': 'de-DE,de;q=0.9,en;q=0.8' },
        });
        expect(htmlDe).toContain('bezahlt');
        const { controller: enController } = buildController();
        const htmlEn = await enController.guestPage(participantFixture.token, {
            query: {},
            headers: {},
        });
        expect(htmlEn).toContain('paid for everyone');
    });
    it('shows a revolut.me pay link when the payer has revolut configured', async () => {
        const { controller } = buildController({
            payerUser: { name: 'Payer Pat', paymentMethod: 'revolut', paymentHandle: 'payerpat' },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).toContain('https://revolut.me/payerpat');
    });
    it('falls back to the account-member payment handle when the user-level one is unset', async () => {
        const { controller, prisma } = buildController({
            payerUser: { name: 'Payer Pat', paymentMethod: null, paymentHandle: null },
            member: { paymentMethod: 'paypal', paymentHandle: 'payerpat-account' },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(prisma.accountMember.findFirst).toHaveBeenCalledWith({
            where: { accountId: 'acc-1', userId: 'payer-1' },
            select: { paymentMethod: true, paymentHandle: true },
        });
        expect(html).toContain('https://paypal.me/payerpat-account');
    });
});
describe('GuestController.guestPage — multi-method payment resolution order', () => {
    it('uses the UserPaymentMethod list first, ignoring the legacy single pair even when both are set', async () => {
        const { controller, prisma } = buildController({
            payerUser: {
                name: 'Payer Pat',
                paymentMethod: 'blik',
                paymentHandle: 'legacy-blik-handle',
                paymentMethods: [
                    { method: 'revolut', handle: 'listed-revolut' },
                    { method: 'paypal', handle: 'listed-paypal' },
                ],
            },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).toContain('https://revolut.me/listed-revolut');
        expect(html).toContain('https://paypal.me/listed-paypal');
        expect(html).not.toContain('legacy-blik-handle');
        expect(prisma.accountMember.findFirst).not.toHaveBeenCalled();
    });
    it('falls back to the legacy single pair exactly as before when the list is empty', async () => {
        const { controller } = buildController({
            payerUser: { name: 'Payer Pat', paymentMethod: 'revolut', paymentHandle: 'payerpat', paymentMethods: [] },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(html).toContain('https://revolut.me/payerpat');
    });
    it('falls back to the AccountMember pair when the list is empty AND the legacy pair is unset', async () => {
        const { controller, prisma } = buildController({
            payerUser: { name: 'Payer Pat', paymentMethod: null, paymentHandle: null, paymentMethods: [] },
            member: { paymentMethod: 'paypal', paymentHandle: 'payerpat-account' },
        });
        const html = await controller.guestPage(participantFixture.token, {});
        expect(prisma.accountMember.findFirst).toHaveBeenCalledWith({
            where: { accountId: 'acc-1', userId: 'payer-1' },
            select: { paymentMethod: true, paymentHandle: true },
        });
        expect(html).toContain('https://paypal.me/payerpat-account');
    });
    it('shows the "no payment info" line when the list is empty, the legacy pair is unset, and the account member has none either', async () => {
        const { controller } = buildController({
            payerUser: { name: 'Payer Pat', paymentMethod: null, paymentHandle: null, paymentMethods: [] },
            member: null,
        });
        const html = await controller.guestPage(participantFixture.token, {});
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
        expect(html).toContain(strings.noPaymentInfo);
    });
});
describe('Legacy pair clearing on PUT /users/me/payment-methods closes the stale-fallback trap', () => {
    it('after saving the list (then emptying it) via replacePaymentMethods, the guest page no longer falls back to the old legacy handle', async () => {
        const legacy = { paymentMethod: 'revolut', paymentHandle: 'legacy-revolut' };
        let methodRows = [];
        const prisma = {
            user: {
                update: jest.fn(async ({ data }) => {
                    if ('paymentMethod' in data)
                        legacy.paymentMethod = data.paymentMethod;
                    if ('paymentHandle' in data)
                        legacy.paymentHandle = data.paymentHandle;
                    return { ...legacy };
                }),
                findUnique: jest.fn(async () => ({
                    name: 'Payer Pat',
                    paymentMethod: legacy.paymentMethod,
                    paymentHandle: legacy.paymentHandle,
                    paymentMethods: [...methodRows]
                        .sort((a, b) => a.sortOrder - b.sortOrder)
                        .map(({ method, handle }) => ({ method, handle })),
                })),
            },
            userPaymentMethod: {
                deleteMany: jest.fn(async () => {
                    methodRows = [];
                    return { count: 0 };
                }),
                createMany: jest.fn(async ({ data }) => {
                    methodRows = data;
                    return { count: data.length };
                }),
                findMany: jest.fn(async () => [...methodRows].sort((a, b) => a.sortOrder - b.sortOrder).map(({ method, handle }) => ({ method, handle }))),
            },
            $transaction: jest.fn(async (ops) => Promise.all(ops)),
            receiptSplitParticipant: {
                findUnique: jest.fn().mockResolvedValue(participantFixture),
                update: jest.fn().mockResolvedValue(undefined),
                findMany: jest.fn().mockResolvedValue([{ itemIds: participantFixture.itemIds }]),
            },
            receiptSplitFlag: { findMany: jest.fn().mockResolvedValue([]) },
            accountMember: { findFirst: jest.fn().mockResolvedValue(null) },
            expense: { findFirst: jest.fn().mockResolvedValue(null) },
        };
        const usersService = new users_service_1.UsersService(prisma, { handleOwnerDeparture: jest.fn() });
        const notificationsService = { sendToUser: jest.fn().mockResolvedValue(true) };
        const guestController = new guest_controller_1.GuestController(new receipt_split_guest_service_1.ReceiptSplitGuestService(prisma, notificationsService));
        await usersService.replacePaymentMethods('payer-1', [{ method: 'blik', handle: 'blik-x' }]);
        expect(legacy).toEqual({ paymentMethod: null, paymentHandle: null });
        await usersService.replacePaymentMethods('payer-1', []);
        const html = await guestController.guestPage(participantFixture.token, {});
        expect(html).not.toContain('legacy-revolut');
        expect(html).not.toContain('revolut.me');
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
        expect(html).toContain(strings.noPaymentInfo);
    });
});
describe('GuestController.markPaid', () => {
    it('is idempotent — a second call leaves claimedAt unchanged and sends only one notification', async () => {
        const { controller, prisma, notificationsService } = buildController({
            participant: { ...participantFixture, claimedAt: null },
        });
        prisma.receiptSplitParticipant.updateMany
            .mockResolvedValueOnce({ count: 1 })
            .mockResolvedValueOnce({ count: 0 });
        await controller.markPaid(participantFixture.token, {});
        await controller.markPaid(participantFixture.token, {});
        expect(prisma.receiptSplitParticipant.updateMany).toHaveBeenCalledTimes(2);
        expect(prisma.receiptSplitParticipant.updateMany).toHaveBeenNthCalledWith(1, {
            where: { id: participantFixture.id, claimedAt: null },
            data: { claimedAt: expect.any(Date) },
        });
        expect(notificationsService.sendToUser).toHaveBeenCalledTimes(1);
    });
    it('routes the payer push through localized notification-i18n functions tagged split_payment_claimed — not hardcoded English, and with no preference-gate literal blocking it', async () => {
        const { controller, notificationsService } = buildController({
            participant: { ...participantFixture, claimedAt: null },
        });
        await controller.markPaid(participantFixture.token, {});
        expect(notificationsService.sendToUser).toHaveBeenCalledWith('payer-1', expect.any(Function), expect.any(Function), expect.objectContaining({ participantId: 'p-1' }), 'split_payment_claimed');
        const [, titleFn, bodyFn] = notificationsService.sendToUser.mock.calls[0];
        expect(titleFn('en')).not.toBe('Someone marked their share as paid');
        expect(bodyFn('en')).not.toContain('Someone marked their share as paid');
        expect(titleFn('en')).toContain('Alice');
        expect(bodyFn('en')).toContain('25.50');
        expect(bodyFn('en')).toContain('USD');
        expect(titleFn('pl')).not.toBe(titleFn('en'));
        expect(bodyFn('pl')).not.toBe(bodyFn('en'));
    });
    it('writes nothing else — only the atomic claimedAt updateMany, no other participant write', async () => {
        const { controller, prisma } = buildController({
            participant: { ...participantFixture, claimedAt: null },
        });
        await controller.markPaid(participantFixture.token, {});
        expect(prisma.receiptSplitParticipant.update).not.toHaveBeenCalled();
    });
    it('answers an unknown token like the GET route does — no participant leak on the write path either', async () => {
        const { controller, prisma } = buildController();
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
        const html = await controller.markPaid('0'.repeat(32), {});
        expect(html).not.toContain('Alice');
        expect(html).not.toContain('25.50');
    });
});
describe('GuestController.flagItem (ABA guest-split-item-dispute)', () => {
    it('answers an unknown token like every other guest route — no participant leak', async () => {
        const { controller, prisma } = buildController();
        prisma.receiptSplitParticipant.findUnique = jest.fn().mockResolvedValue(null);
        const html = await controller.flagItem('0'.repeat(32), {}, {});
        expect(html).not.toContain('Alice');
        expect(html).not.toContain('25.50');
    });
    it('creates a flag for a real claimed itemId and notifies the payer, tagged split_item_flagged', async () => {
        const { controller, prisma, notificationsService } = buildController();
        await controller.flagItem(participantFixture.token, { itemId: 'item-1', note: 'not mine' }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenCalledWith({
            data: {
                accountId: 'acc-1',
                participantId: 'p-1',
                expenseId: 'exp-1',
                itemId: 'item-1',
                note: 'not mine',
            },
        });
        expect(notificationsService.sendToUser).toHaveBeenCalledWith('payer-1', expect.any(Function), expect.any(Function), { participantId: 'p-1' }, 'split_item_flagged');
        const [, titleFn, bodyFn] = notificationsService.sendToUser.mock.calls[0];
        expect(titleFn('en')).toContain('Alice');
        expect(titleFn('pl')).not.toBe(titleFn('en'));
        expect(bodyFn('pl')).not.toBe(bodyFn('en'));
    });
    it("clamps an itemId that doesn't belong to this participant's own claimed items to a whole-share report, rather than erroring or leaking it", async () => {
        const { controller, prisma } = buildController();
        await controller.flagItem(participantFixture.token, { itemId: 'item-2' }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ itemId: null }),
        });
    });
    it('treats an absent itemId as a whole-share report', async () => {
        const { controller, prisma } = buildController();
        await controller.flagItem(participantFixture.token, {}, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ itemId: null }),
        });
    });
    it('trims and caps the note at 500 characters, and stores null for an empty/whitespace-only note', async () => {
        const { controller, prisma } = buildController();
        await controller.flagItem(participantFixture.token, { note: '  padded  ' }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenLastCalledWith({
            data: expect.objectContaining({ note: 'padded' }),
        });
        const long = 'x'.repeat(600);
        await controller.flagItem(participantFixture.token, { note: long }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenLastCalledWith({
            data: expect.objectContaining({ note: 'x'.repeat(500) }),
        });
        await controller.flagItem(participantFixture.token, { note: '   ' }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenLastCalledWith({
            data: expect.objectContaining({ note: null }),
        });
    });
    it('dedups: a second flag on the same (participant, itemId) updates the note instead of creating a second row, and does not re-notify', async () => {
        const { controller, prisma, notificationsService } = buildController();
        prisma.receiptSplitFlag.findFirst = jest.fn().mockResolvedValue({ id: 'existing-flag' });
        await controller.flagItem(participantFixture.token, { itemId: 'item-1', note: 'updated note' }, {});
        expect(prisma.receiptSplitFlag.create).not.toHaveBeenCalled();
        expect(prisma.receiptSplitFlag.update).toHaveBeenCalledWith({
            where: { id: 'existing-flag' },
            data: { note: 'updated note' },
        });
        expect(notificationsService.sendToUser).not.toHaveBeenCalled();
    });
    it('renders a not-yet-flagged item as a live form, and a flagged one as "reported" instead', async () => {
        const { controller: freshController } = buildController();
        const freshHtml = await freshController.flagItem(participantFixture.token, {}, {});
        expect(freshHtml).toContain('name="itemId" value="item-1"');
        expect(freshHtml).not.toContain('class="flag-reported"');
        const { controller: flaggedController, prisma: flaggedPrisma } = buildController();
        flaggedPrisma.receiptSplitFlag.findMany = jest.fn().mockResolvedValue([{ itemId: 'item-1' }]);
        const htmlAfter = await flaggedController.guestPage(participantFixture.token, {});
        expect(htmlAfter).toContain('class="flag-reported"');
        expect(htmlAfter).not.toContain('name="itemId" value="item-1"');
    });
    it('is independent of payment status — a claimed/settled participant can still flag', async () => {
        const { controller, prisma } = buildController({
            participant: { ...participantFixture, claimedAt: new Date(), settledAt: new Date() },
        });
        await controller.flagItem(participantFixture.token, { itemId: 'item-1' }, {});
        expect(prisma.receiptSplitFlag.create).toHaveBeenCalled();
    });
});
describe('GuestController guard metadata — the no-authentication invariant', () => {
    const GUARDS_METADATA = '__guards__';
    function nonThrottlerGuardNames(target) {
        const guards = Reflect.getMetadata(GUARDS_METADATA, target) ?? [];
        return guards.filter((g) => g !== throttler_1.ThrottlerGuard).map((g) => g.name);
    }
    it('attaches no authentication guard on the controller class', () => {
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController)).toEqual([]);
    });
    it('attaches no authentication guard on GET /:token, and keeps ThrottlerGuard', () => {
        const guards = Reflect.getMetadata(GUARDS_METADATA, guest_controller_1.GuestController.prototype.guestPage) ?? [];
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController.prototype.guestPage)).toEqual([]);
        expect(guards).toContain(throttler_1.ThrottlerGuard);
    });
    it('attaches no authentication guard on POST /:token/paid, and keeps ThrottlerGuard', () => {
        const guards = Reflect.getMetadata(GUARDS_METADATA, guest_controller_1.GuestController.prototype.markPaid) ?? [];
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController.prototype.markPaid)).toEqual([]);
        expect(guards).toContain(throttler_1.ThrottlerGuard);
    });
    it('attaches no authentication guard on GET /g/:groupToken, and keeps ThrottlerGuard', () => {
        const guards = Reflect.getMetadata(GUARDS_METADATA, guest_controller_1.GuestController.prototype.groupPicker) ?? [];
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController.prototype.groupPicker)).toEqual([]);
        expect(guards).toContain(throttler_1.ThrottlerGuard);
    });
    it('attaches no authentication guard on GET /g/:groupToken/:seq, and keeps ThrottlerGuard', () => {
        const guards = Reflect.getMetadata(GUARDS_METADATA, guest_controller_1.GuestController.prototype.groupConfirm) ?? [];
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController.prototype.groupConfirm)).toEqual([]);
        expect(guards).toContain(throttler_1.ThrottlerGuard);
    });
    it('attaches no authentication guard on POST /:token/flag, and keeps ThrottlerGuard', () => {
        const guards = Reflect.getMetadata(GUARDS_METADATA, guest_controller_1.GuestController.prototype.flagItem) ?? [];
        expect(nonThrottlerGuardNames(guest_controller_1.GuestController.prototype.flagItem)).toEqual([]);
        expect(guards).toContain(throttler_1.ThrottlerGuard);
    });
});
const groupAnchorFixture = {
    id: 'p-anchor',
    expenseId: 'exp-1',
    cancelledAt: null,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 10),
};
function buildGroupController(opts = {}) {
    const anchor = opts.anchor === undefined ? groupAnchorFixture : opts.anchor;
    const siblings = opts.siblings ??
        [
            { seq: 0, name: 'Alice' },
            { seq: 1, name: 'Bob' },
        ];
    const prisma = {
        receiptSplitParticipant: {
            findUnique: jest.fn().mockResolvedValue(anchor),
            findMany: jest.fn().mockResolvedValue(siblings),
            findFirst: jest
                .fn()
                .mockResolvedValue(opts.sibling === undefined ? { name: 'Alice', token: 'a'.repeat(32) } : opts.sibling),
        },
        expense: {
            findUnique: jest.fn().mockResolvedValue({ merchant: opts.merchant ?? 'Test Diner' }),
        },
    };
    const notificationsService = { sendToUser: jest.fn() };
    const controller = new guest_controller_1.GuestController(new receipt_split_guest_service_1.ReceiptSplitGuestService(prisma, notificationsService));
    return { controller, prisma };
}
describe('GuestController.groupPicker (ABA — QR-code bill split)', () => {
    it('needs no authentication and renders a names-only list', async () => {
        const { controller } = buildGroupController();
        const html = await controller.groupPicker('g'.repeat(32), {});
        expect(html).toContain('Alice');
        expect(html).toContain('Bob');
    });
    it('never renders an amount, a currency code, or a payment status — names and hrefs only', async () => {
        const { controller } = buildGroupController();
        const html = await controller.groupPicker('g'.repeat(32), {});
        expect(html).not.toMatch(/USD|EUR|PLN/);
        expect(html).not.toMatch(/settled|claimed|opened/i);
    });
    it('never embeds a real per-participant /s/:token link — only /s/g/:groupToken/:seq confirm links', async () => {
        const { controller } = buildGroupController();
        const groupToken = 'g'.repeat(32);
        const html = await controller.groupPicker(groupToken, {});
        expect(html).toContain(`/s/g/${groupToken}/0`);
        expect(html).toContain(`/s/g/${groupToken}/1`);
        expect(html).not.toMatch(/\/s\/[0-9a-f]{32}(?!\/)/);
    });
    it('answers an unknown, an expired, and a cancelled groupToken identically', async () => {
        const unknown = await buildGroupController({ anchor: null }).controller.groupPicker('0'.repeat(32), {});
        const expired = await buildGroupController({
            anchor: { ...groupAnchorFixture, expiresAt: new Date('2000-01-01') },
        }).controller.groupPicker('1'.repeat(32), {});
        const cancelled = await buildGroupController({
            anchor: { ...groupAnchorFixture, cancelledAt: new Date() },
        }).controller.groupPicker('2'.repeat(32), {});
        expect(expired).toBe(unknown);
        expect(cancelled).toBe(unknown);
    });
});
describe('GuestController.groupConfirm (ABA — QR-code bill split)', () => {
    it('renders a "is this you?" confirmation naming the picked participant, with a Yes link to their real token page', async () => {
        const { controller } = buildGroupController({
            sibling: { name: 'Alice', token: 'a'.repeat(32) },
        });
        const groupToken = 'g'.repeat(32);
        const html = await controller.groupConfirm(groupToken, '0', {});
        expect(html).toContain('Alice');
        expect(html).toContain(`/s/${'a'.repeat(32)}`);
        expect(html).toContain(`/s/g/${groupToken}`);
    });
    it('renders the not-found page for an out-of-range seq', async () => {
        const { controller } = buildGroupController({ sibling: null });
        const html = await controller.groupConfirm('g'.repeat(32), '99', {});
        expect(html).not.toContain('Alice');
    });
    it('renders the not-found page for a non-numeric seq without throwing', async () => {
        const { controller } = buildGroupController();
        await expect(controller.groupConfirm('g'.repeat(32), 'not-a-number', {})).resolves.toEqual(expect.any(String));
    });
    it('answers an unknown groupToken the same way regardless of seq', async () => {
        const { controller } = buildGroupController({ anchor: null });
        const html = await controller.groupConfirm('0'.repeat(32), '0', {});
        expect(html).not.toContain('Alice');
    });
});
describe('renderGuestPage — pay affordance suppressed once payment is claimed', () => {
    const baseModel = {
        guestName: 'Alice',
        merchant: 'Test Diner',
        dateLabel: '2026-07-20',
        payerName: 'Payer Pat',
        amount: 25.5,
        currencyCode: 'USD',
        items: null,
        status: 'sent',
        paymentMethods: [
            {
                method: 'revolut',
                paymentLink: 'https://revolut.me/payerpat?amount=25.5&currency=USD',
                instructions: null,
                handle: 'payerpat',
            },
        ],
        postPaidAction: '/s/token/paid',
        receiptUrl: null,
        flagAction: '/s/token/flag',
        wholeShareFlagged: false,
    };
    const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
    describe('acquisition CTA at the foot of the page', () => {
        it('never offers the App Store, whose id has always been a placeholder', () => {
            const html = (0, guest_page_1.renderGuestPage)(baseModel, strings);
            expect(html).not.toContain('apps.apple.com');
            expect(html).not.toContain('id000000000');
        });
        it('points its primary action at the web app, which works on every device', () => {
            const html = (0, guest_page_1.renderGuestPage)(baseModel, strings);
            expect(html).toContain('https://app.ai-budget.pl/');
            expect(html).toContain(strings.ctaButton);
        });
        it('tags the link so the channel is attributable instead of reading as direct', () => {
            const html = (0, guest_page_1.renderGuestPage)(baseModel, strings);
            expect(html).toContain('src=split');
            expect(html).toContain('loc=guest');
        });
        it('keeps Google Play as the secondary link', () => {
            const html = (0, guest_page_1.renderGuestPage)(baseModel, strings);
            expect(html).toContain('play.google.com/store/apps/details?id=com.budget.assistant');
        });
        it('tags the Play link so an install from this page is attributed (ABA-734)', () => {
            const html = (0, guest_page_1.renderGuestPage)(baseModel, strings);
            expect(html).toContain('id=com.budget.assistant&amp;referrer=src%3Dsplit%26loc%3Dguest');
        });
        it('does not use the pay button class, so it cannot pass for a payment action', () => {
            const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, status: 'settled' }, strings);
            expect(html).toContain('<a class="btn btn-cta"');
            expect(html).not.toContain('<a class="btn btn-primary"');
        });
    });
    it.each(['sent', 'opened'])('shows the pay button while status is "%s" (not yet claimed)', (status) => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, status }, strings);
        expect(html).toContain('<a class="btn btn-primary"');
        expect(html).toContain('https://revolut.me/payerpat');
    });
    it.each(['claimed', 'settled'])('hides the pay button once status is "%s"', (status) => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, status }, strings);
        expect(html).not.toContain('<a class="btn btn-primary"');
        expect(html).not.toContain('https://revolut.me/payerpat');
    });
    it('hides the BLIK box too once claimed, not just the revolut/paypal button', () => {
        const model = {
            ...baseModel,
            status: 'claimed',
            paymentMethods: [
                { method: 'blik', paymentLink: null, instructions: 'blik', handle: 'blik-handle' },
            ],
        };
        const html = (0, guest_page_1.renderGuestPage)(model, strings);
        expect(html).not.toContain('<div class="blik-box">');
        expect(html).not.toContain('blik-handle');
    });
    it.each([
        ['other', 'claimed'],
        ['other', 'settled'],
        ['cash', 'claimed'],
        ['cash', 'settled'],
    ])('hides the "%s" instructions box too once status is "%s" — not just revolut/blik', (method, status) => {
        const model = {
            ...baseModel,
            status,
            paymentMethods: [
                { method, paymentLink: null, instructions: method, handle: 'a-handle' },
            ],
        };
        const html = (0, guest_page_1.renderGuestPage)(model, strings);
        expect(html).not.toContain('<div class="blik-box">');
        expect(html).not.toContain('a-handle');
    });
    it('still shows the "marked as paid" confirmation once claimed (the pay button disappears, the notice does not)', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, status: 'claimed' }, strings);
        expect(html).toContain(strings.claimedNotice);
    });
});
describe('renderGuestPage — multiple payment methods (one block per method)', () => {
    const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
    const baseModel = {
        guestName: 'Alice',
        merchant: 'Test Diner',
        dateLabel: '2026-07-20',
        payerName: 'Payer Pat',
        amount: 25.5,
        currencyCode: 'USD',
        items: null,
        status: 'sent',
        paymentMethods: [],
        postPaidAction: '/s/token/paid',
        receiptUrl: null,
        flagAction: '/s/token/flag',
        wholeShareFlagged: false,
    };
    it('renders one button per link-capable method, in order — two methods produce two buttons', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle', instructions: null, handle: 'rev-handle' },
                { method: 'paypal', paymentLink: 'https://paypal.me/pp-handle/25.50', instructions: null, handle: 'pp-handle' },
            ],
        }, strings);
        const buttonCount = (html.match(/<a class="btn btn-primary"/g) ?? []).length;
        expect(buttonCount).toBe(2);
        expect(html).toContain('https://revolut.me/rev-handle');
        expect(html).toContain('https://paypal.me/pp-handle/25.50');
        expect(html.indexOf('https://revolut.me/rev-handle')).toBeLessThan(html.indexOf('https://paypal.me/pp-handle/25.50'));
    });
    it('BLIK produces the instructions box, not a link button', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'blik', paymentLink: null, instructions: 'blik', handle: 'blik-handle' }] }, strings);
        expect(html).not.toContain('<a class="btn btn-primary"');
        expect(html).toContain('<div class="blik-box">');
        expect(html).toContain(strings.blikInstructions('blik-handle'));
    });
    it('"other" with a handle produces its own instruction text — "Pay directly", not the BLIK line', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'other', paymentLink: null, instructions: 'other', handle: 'PL61 1090 1014 0000 0712 1981 2874' }] }, strings);
        expect(html).not.toContain('<a class="btn btn-primary"');
        expect(html).toContain('<div class="blik-box">');
        expect(html).toContain(strings.otherInstructions('PL61 1090 1014 0000 0712 1981 2874'));
        expect(html).not.toContain(strings.blikInstructions('PL61 1090 1014 0000 0712 1981 2874'));
        expect(html).not.toContain(strings.cashInstructions('PL61 1090 1014 0000 0712 1981 2874'));
    });
    it('"cash" with a handle produces its own, different instruction text — "Settle in cash", not "other"\'s or BLIK\'s', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'cash', paymentLink: null, instructions: 'cash', handle: 'in person, at the office' }] }, strings);
        expect(html).not.toContain('<a class="btn btn-primary"');
        expect(html).toContain('<div class="blik-box">');
        expect(html).toContain(strings.cashInstructions('in person, at the office'));
        expect(html).not.toContain(strings.otherInstructions('in person, at the office'));
        expect(html).not.toContain(strings.blikInstructions('in person, at the office'));
        expect(strings.cashInstructions('x')).not.toBe(strings.otherInstructions('x'));
        expect(strings.cashInstructions('x')).not.toBe(strings.blikInstructions('x'));
        expect(strings.otherInstructions('x')).not.toBe(strings.blikInstructions('x'));
    });
    it('renders a button AND a box together when a link-capable method and BLIK are both offered', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle', instructions: null, handle: 'rev-handle' },
                { method: 'blik', paymentLink: null, instructions: 'blik', handle: 'blik-handle' },
            ],
        }, strings);
        expect(html).toContain('<a class="btn btn-primary"');
        expect(html).toContain('<div class="blik-box">');
    });
    it('escapes every handle — including a BLIK handle rendered inside the instructions box', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'blik', paymentLink: null, instructions: 'blik', handle: '<b>evil</b>' }] }, strings);
        expect(html).not.toContain('<b>evil</b>');
        expect(html).toContain('&lt;b&gt;evil&lt;/b&gt;');
    });
    it('escapes an HTML-bearing handle for "other" too, not just BLIK', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'other', paymentLink: null, instructions: 'other', handle: '<img src=x onerror=alert(1)>' }] }, strings);
        expect(html).not.toContain('<img src=x onerror=alert(1)>');
        expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });
    it('escapes an HTML-bearing handle for "cash" too', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'cash', paymentLink: null, instructions: 'cash', handle: '<script>alert(1)</script>' }] }, strings);
        expect(html).not.toContain('<script>alert(1)</script>');
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });
    it('shows the "no payment info" line only when the method list is empty', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [] }, strings);
        expect(html).toContain(strings.noPaymentInfo);
        expect(html).not.toContain('<a class="btn btn-primary"');
        expect(html).not.toContain('<div class="blik-box">');
    });
    it('shows the "no payment info" line when every configured method resolves to nothing renderable (e.g. "other" with an empty handle)', () => {
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'other', paymentLink: null, instructions: null, handle: '' }] }, strings);
        expect(html).toContain(strings.noPaymentInfo);
        expect(html).not.toContain('<div class="blik-box">');
    });
    it('does NOT show the "no payment info" line when at least one method rendered something', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'other', paymentLink: null, instructions: null, handle: '' },
                { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle', instructions: null, handle: 'rev-handle' },
            ],
        }, strings);
        expect(html).not.toContain(strings.noPaymentInfo);
        expect(html).toContain('https://revolut.me/rev-handle');
    });
});
describe('buildGuestPayLink — resolving a method+handle pair to a link or an instruction kind', () => {
    it("resolves 'other' with a handle to the 'other' instruction kind, no link", () => {
        const result = (0, guest_page_1.buildGuestPayLink)('other', 'PL61 1090 1014 0000 0712 1981 2874', 25.5, 'USD');
        expect(result).toEqual({ paymentLink: null, instructions: 'other' });
    });
    it("resolves 'cash' with a handle to the 'cash' instruction kind, no link", () => {
        const result = (0, guest_page_1.buildGuestPayLink)('cash', 'in person, at the office', 25.5, 'USD');
        expect(result).toEqual({ paymentLink: null, instructions: 'cash' });
    });
    it("resolves 'blik' with a handle to the 'blik' instruction kind — unchanged", () => {
        const result = (0, guest_page_1.buildGuestPayLink)('blik', '+48123456789', 25.5, 'USD');
        expect(result).toEqual({ paymentLink: null, instructions: 'blik' });
    });
    it("'other' with an EMPTY handle produces no payment affordance at all", () => {
        const result = (0, guest_page_1.buildGuestPayLink)('other', '', 25.5, 'USD');
        expect(result).toEqual({ paymentLink: null, instructions: null });
    });
    it("'cash' with a null/undefined handle also produces no payment affordance", () => {
        expect((0, guest_page_1.buildGuestPayLink)('cash', null, 25.5, 'USD')).toEqual({ paymentLink: null, instructions: null });
        expect((0, guest_page_1.buildGuestPayLink)('cash', undefined, 25.5, 'USD')).toEqual({ paymentLink: null, instructions: null });
    });
    it('revolut and paypal are unaffected — still build a real link, not an instruction kind', () => {
        expect((0, guest_page_1.buildGuestPayLink)('revolut', 'rev-handle', 25.5, 'USD')).toEqual({
            paymentLink: 'https://revolut.me/rev-handle?amount=25.5&currency=USD',
            instructions: null,
        });
        expect((0, guest_page_1.buildGuestPayLink)('paypal', 'pp-handle', 25.5, 'USD')).toEqual({
            paymentLink: 'https://paypal.me/pp-handle/25.5USD',
            instructions: null,
        });
    });
});
describe('renderGuestPage — box-sizing reset keeps the pay button inside its card', () => {
    const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
    it('the stylesheet carries a universal box-sizing:border-box reset, applied before every other rule', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            guestName: 'Alice',
            merchant: 'Test Diner',
            dateLabel: '2026-07-20',
            payerName: 'Payer Pat',
            amount: 25.5,
            currencyCode: 'USD',
            items: null,
            status: 'sent',
            paymentMethods: [],
            postPaidAction: '/s/token/paid',
            receiptUrl: null,
            flagAction: '/s/token/flag',
            wholeShareFlagged: false,
        }, strings);
        const styleOpen = html.indexOf('<style>');
        const resetIndex = html.indexOf('*,*::before,*::after{box-sizing:border-box}');
        const btnRuleIndex = html.indexOf('.btn{');
        expect(styleOpen).toBeGreaterThan(-1);
        expect(resetIndex).toBe(styleOpen + '<style>'.length);
        expect(resetIndex).toBeLessThan(btnRuleIndex);
    });
});
describe('renderGuestPage — each pay block now names its destination method and shows the handle', () => {
    const strings = (0, guest_page_i18n_1.getGuestPageStrings)('en');
    const baseModel = {
        guestName: 'Alice',
        merchant: 'Test Diner',
        dateLabel: '2026-07-20',
        payerName: 'Payer Pat',
        amount: 25.5,
        currencyCode: 'USD',
        items: null,
        status: 'sent',
        paymentMethods: [],
        postPaidAction: '/s/token/paid',
        receiptUrl: null,
        flagAction: '/s/token/flag',
        wholeShareFlagged: false,
    };
    it('a Revolut block\'s button says "Pay via Revolut" and shows the raw handle in a muted line underneath', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle?amount=25.5&currency=USD', instructions: null, handle: 'rev-handle' },
            ],
        }, strings);
        expect(html).toContain('>Pay via Revolut<');
        expect(html).toContain('<div class="pay-handle">rev-handle</div>');
        expect(html).not.toContain('>Pay Payer Pat<');
    });
    it('a PayPal block\'s button says "Pay via PayPal"', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [{ method: 'paypal', paymentLink: 'https://paypal.me/pp-handle/25.50', instructions: null, handle: 'pp-handle' }],
        }, strings);
        expect(html).toContain('>Pay via PayPal<');
        expect(html).toContain('<div class="pay-handle">pp-handle</div>');
    });
    it('two link-capable methods together produce two DISTINGUISHABLE button labels, not two identical ones', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle', instructions: null, handle: 'rev-handle' },
                { method: 'paypal', paymentLink: 'https://paypal.me/pp-handle/25.50', instructions: null, handle: 'pp-handle' },
            ],
        }, strings);
        expect(html).toContain('>Pay via Revolut<');
        expect(html).toContain('>Pay via PayPal<');
        expect(html).toContain('<div class="pay-handle">rev-handle</div>');
        expect(html).toContain('<div class="pay-handle">pp-handle</div>');
        expect(strings.payButton(strings.methodLabel('revolut'))).not.toBe(strings.payButton(strings.methodLabel('paypal')));
    });
    it('escapes an HTML-bearing handle in both the button link (href) and the new handle line underneath it', () => {
        const evilHandle = '<script>alert(1)</script>';
        const { paymentLink } = (0, guest_page_1.buildGuestPayLink)('revolut', evilHandle, 25.5, 'USD');
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'revolut', paymentLink, instructions: null, handle: evilHandle }] }, strings);
        expect(html).not.toContain('<script>alert(1)</script>');
        expect(html).toContain(encodeURIComponent(evilHandle));
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });
    it('escapes the button href itself as defense-in-depth, independent of the URL-encoding buildGuestPayLink already applies to a real handle', () => {
        const maliciousLink = 'https://revolut.me/x"><script>alert(1)</script>';
        const html = (0, guest_page_1.renderGuestPage)({ ...baseModel, paymentMethods: [{ method: 'revolut', paymentLink: maliciousLink, instructions: null, handle: 'rev-handle' }] }, strings);
        expect(html).not.toContain('<script>alert(1)</script>');
        expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });
    it('gives blik/other/cash instruction boxes the same method-name heading, so all three read apart at a glance', () => {
        const html = (0, guest_page_1.renderGuestPage)({
            ...baseModel,
            paymentMethods: [
                { method: 'blik', paymentLink: null, instructions: 'blik', handle: 'blik-handle' },
                { method: 'other', paymentLink: null, instructions: 'other', handle: 'PL61 1090 1014 0000 0712 1981 2874' },
                { method: 'cash', paymentLink: null, instructions: 'cash', handle: 'in person, at the office' },
            ],
        }, strings);
        expect(html).toContain('<div class="pay-method">BLIK</div>');
        expect(html).toContain('<div class="pay-method">Other</div>');
        expect(html).toContain('<div class="pay-method">Cash</div>');
    });
    it('does not render the destination markup at all once claimed or settled (no duplicate-payment invitation)', () => {
        for (const status of ['claimed', 'settled']) {
            const html = (0, guest_page_1.renderGuestPage)({
                ...baseModel,
                status,
                paymentMethods: [
                    { method: 'revolut', paymentLink: 'https://revolut.me/rev-handle', instructions: null, handle: 'rev-handle' },
                    { method: 'blik', paymentLink: null, instructions: 'blik', handle: 'blik-handle' },
                ],
            }, strings);
            expect(html).not.toContain('<div class="pay-handle">');
            expect(html).not.toContain('<div class="pay-method">');
            expect(html).not.toContain('rev-handle');
            expect(html).not.toContain('blik-handle');
            expect(html).not.toContain('Pay via Revolut');
        }
    });
});
describe('guest-page-i18n — methodLabel + payButton exist and produce real text in all 9 languages', () => {
    const langs = ['en', 'ru', 'ua', 'pl', 'es', 'fr', 'de', 'be', 'nl', 'pt', 'br'];
    it.each(langs)('lang "%s" resolves a non-empty method label and pay-button string for every method', (lang) => {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)(lang);
        if (lang !== 'en')
            expect(strings.yourShareLabel).not.toBe((0, guest_page_i18n_1.getGuestPageStrings)('en').yourShareLabel);
        for (const method of ['revolut', 'paypal', 'blik', 'cash', 'other']) {
            const label = strings.methodLabel(method);
            expect(typeof label).toBe('string');
            expect(label.length).toBeGreaterThan(0);
            const button = strings.payButton(label);
            expect(typeof button).toBe('string');
            expect(button.length).toBeGreaterThan(0);
            expect(button).toContain(label);
        }
    });
    it.each(langs)('lang "%s" keeps the brand names Revolut/PayPal/BLIK untranslated, matching the untranslated pay-link shapes', (lang) => {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)(lang);
        expect(strings.methodLabel('revolut')).toBe('Revolut');
        expect(strings.methodLabel('paypal')).toBe('PayPal');
        expect(strings.methodLabel('blik')).toBe('BLIK');
    });
});
describe('resolveGuestLang — external language tags', () => {
    const { resolveGuestLang } = require('./helpers/guest-page-i18n');
    const withHeader = (h) => resolveGuestLang({ query: {}, headers: { 'accept-language': h } });
    it('maps pt-BR to br, other pt-* to pt, uk to ua', () => {
        expect(withHeader('pt-BR,pt;q=0.9')).toBe('br');
        expect(withHeader('pt-PT')).toBe('pt');
        expect(withHeader('uk-UA')).toBe('ua');
    });
    it('treats ?lang= internal codes as exact and resolves external tags', () => {
        expect(resolveGuestLang({ query: { lang: 'pt' }, headers: {} })).toBe('pt');
        expect(resolveGuestLang({ query: { lang: 'pt-BR' }, headers: {} })).toBe('br');
        expect(withHeader('pt')).toBe('br');
    });
});
//# sourceMappingURL=guest.controller.spec.js.map