"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const groups_service_1 = require("./groups.service");
const group_member_guard_1 = require("./guards/group-member.guard");
const group_active_guard_1 = require("./guards/group-active.guard");
const group_owner_guard_1 = require("./guards/group-owner.guard");
const G = 'g-1';
const A = 'm-alice';
const B = 'm-bob';
const C = 'm-carol';
function mkMember(id, userId, over = {}) {
    return {
        id,
        groupId: G,
        userId,
        displayName: id,
        nameKey: id,
        claimTokenHash: null,
        paymentMethod: null,
        paymentHandle: null,
        removedAt: null,
        createdAt: new Date('2026-01-01'),
        ...over,
    };
}
describe('GroupsService', () => {
    let service;
    let prisma;
    let cache;
    let notifications;
    let group;
    let members;
    let expenses;
    let settlements;
    beforeEach(() => {
        group = {
            id: G,
            name: 'Flat',
            emoji: null,
            currencyCode: 'PLN',
            ownerUserId: 'u-alice',
            guestToken: 'tok',
            guestAccess: true,
            status: 'active',
            ledgerVersion: 3,
        };
        members = [mkMember(A, 'u-alice'), mkMember(B, null), mkMember(C, 'u-carol')];
        expenses = [
            {
                id: 'e1',
                paidByMemberId: A,
                amount: 90,
                date: new Date('2026-01-10'),
                shares: [
                    { memberId: A, shareAmount: 30 },
                    { memberId: B, shareAmount: 30 },
                    { memberId: C, shareAmount: 30 },
                ],
            },
        ];
        settlements = [];
        const memberFindFirst = jest.fn(async ({ where }) => {
            const m = members.find((x) => (where.id === undefined || x.id === where.id) &&
                (where.groupId === undefined || x.groupId === where.groupId) &&
                (where.userId === undefined || x.userId === where.userId) &&
                (where.removedAt === undefined || x.removedAt === where.removedAt));
            return m ? { ...m, group: { ownerUserId: group.ownerUserId } } : null;
        });
        prisma = {
            expenseGroup: {
                findUnique: jest.fn(async () => group),
                update: jest.fn(async () => group),
                updateMany: jest.fn(async () => ({ count: 1 })),
                count: jest.fn(async () => 0),
                create: jest.fn(),
                delete: jest.fn(),
            },
            expenseGroupMember: {
                findFirst: memberFindFirst,
                findMany: jest.fn(async ({ where }) => {
                    if (where?.id?.in)
                        return members.filter((m) => where.id.in.includes(m.id) && m.groupId === where.groupId && m.removedAt === null);
                    return members.filter((m) => m.removedAt === null);
                }),
                count: jest.fn(async () => members.length),
                create: jest.fn(),
                update: jest.fn(),
                updateMany: jest.fn(async () => ({ count: 1 })),
            },
            groupExpense: {
                findMany: jest.fn(async () => expenses),
                findFirst: jest.fn(async () => null),
                count: jest.fn(async () => expenses.length),
                create: jest.fn(),
                update: jest.fn(),
            },
            groupExpenseShare: { deleteMany: jest.fn() },
            groupSettlement: {
                findMany: jest.fn(async () => settlements),
                findFirst: jest.fn(async () => null),
                create: jest.fn(),
                update: jest.fn(),
            },
            $transaction: jest.fn(async (fn) => fn(prisma)),
        };
        cache = { setIfAbsent: jest.fn(async () => true) };
        notifications = { sendToUser: jest.fn(async () => true) };
        service = new groups_service_1.GroupsService(prisma, cache, notifications, { getRates: jest.fn() });
    });
    describe('guards', () => {
        const ctx = (req) => ({ switchToHttp: () => ({ getRequest: () => req }) });
        it('GroupMemberGuard answers 404 for a non-member', async () => {
            const p = { expenseGroupMember: { findFirst: jest.fn(async () => null) } };
            const guard = new group_member_guard_1.GroupMemberGuard(p);
            await expect(guard.canActivate(ctx({ params: { groupId: G }, user: { id: 'stranger' } }))).rejects.toBeInstanceOf(common_1.NotFoundException);
        });
        it('GroupMemberGuard sets groupId from the found row', async () => {
            const p = {
                expenseGroupMember: {
                    findFirst: jest.fn(async () => ({ id: A, userId: 'u', groupId: 'real-group', group: { id: 'real-group', ownerUserId: 'u', status: 'active' } })),
                },
            };
            const req = { params: { groupId: 'param-group' }, user: { id: 'u' } };
            await new group_member_guard_1.GroupMemberGuard(p).canActivate(ctx(req));
            expect(req.groupId).toBe('real-group');
            expect(req.groupMember.id).toBe(A);
        });
        it('GroupOwnerGuard rejects a non-owner and GroupActiveGuard rejects an archived group', () => {
            expect(() => new group_owner_guard_1.GroupOwnerGuard().canActivate(ctx({ user: { id: 'x' }, groupMember: { group: { ownerUserId: 'y' } } }))).toThrow(common_1.ForbiddenException);
            expect(() => new group_active_guard_1.GroupActiveGuard().canActivate(ctx({ groupMember: { group: { status: 'archived' } } }))).toThrow(common_1.ForbiddenException);
            expect(new group_active_guard_1.GroupActiveGuard().canActivate(ctx({ groupMember: { group: { status: 'active' } } }))).toBe(true);
        });
    });
    describe('detail', () => {
        it('never exposes a userId on a member', async () => {
            const d = await service.getDetail(G, A);
            expect(JSON.stringify(d)).not.toContain('u-alice');
            expect(d.members.find((m) => m.id === A).isAppUser).toBe(true);
            expect(d.members.find((m) => m.id === B).isAppUser).toBe(false);
            expect(d.isOwner).toBe(true);
            expect(d.guestUrl).toMatch(/\/g\/tok$/);
            expect(d.balances.reduce((s, b) => s + b.netAmount, 0)).toBeCloseTo(0, 2);
        });
    });
    describe('buildGuestUrl base (ABA-649)', () => {
        const saved = { g: process.env.GROUP_SHARE_BASE_URL, a: process.env.APP_PUBLIC_URL };
        afterEach(() => {
            for (const [k, v] of [['GROUP_SHARE_BASE_URL', saved.g], ['APP_PUBLIC_URL', saved.a]]) {
                if (v === undefined)
                    delete process.env[k];
                else
                    process.env[k] = v;
            }
        });
        it('defaults to the API host when neither variable is set', async () => {
            delete process.env.GROUP_SHARE_BASE_URL;
            delete process.env.APP_PUBLIC_URL;
            expect((await service.getDetail(G, A)).guestUrl).toBe('https://api.ai-budget.pl/g/tok');
        });
        it('uses GROUP_SHARE_BASE_URL when set (trailing slash trimmed)', async () => {
            process.env.GROUP_SHARE_BASE_URL = 'https://ai-budget.pl/';
            expect((await service.getDetail(G, A)).guestUrl).toBe('https://ai-budget.pl/g/tok');
        });
        it('prefers GROUP_SHARE_BASE_URL over APP_PUBLIC_URL, and falls back to APP_PUBLIC_URL', async () => {
            process.env.APP_PUBLIC_URL = 'https://example.test';
            process.env.GROUP_SHARE_BASE_URL = 'https://ai-budget.pl';
            expect((await service.getDetail(G, A)).guestUrl).toBe('https://ai-budget.pl/g/tok');
            delete process.env.GROUP_SHARE_BASE_URL;
            expect((await service.getDetail(G, A)).guestUrl).toBe('https://example.test/g/tok');
        });
    });
    describe('createExpense', () => {
        const dto = (over = {}) => ({
            clientRequestId: 'req-00000001',
            description: 'Groceries',
            amount: 60,
            date: '2026-01-12',
            paidByMemberId: A,
            splitType: 'equal',
            shares: [{ memberId: A }, { memberId: B }],
            ...over,
        });
        it('creates, bumps ledgerVersion in the same transaction and recreates shares', async () => {
            await service.createExpense(G, A, dto());
            expect(prisma.$transaction).toHaveBeenCalled();
            expect(prisma.groupExpense.create).toHaveBeenCalled();
            expect(prisma.expenseGroup.update).toHaveBeenCalledWith(expect.objectContaining({ data: { ledgerVersion: { increment: 1 } } }));
        });
        it('rejects a foreign memberId as payer (IDOR)', async () => {
            await expect(service.createExpense(G, A, dto({ paidByMemberId: 'foreign-member' }))).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('rejects a foreign memberId in shares (IDOR)', async () => {
            await expect(service.createExpense(G, A, dto({ shares: [{ memberId: A }, { memberId: 'foreign-member' }] }))).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('rejects a removed member as a share', async () => {
            members[1].removedAt = new Date();
            await expect(service.createExpense(G, A, dto())).rejects.toBeInstanceOf(common_1.NotFoundException);
        });
        it('is idempotent on clientRequestId (pre-check)', async () => {
            prisma.groupExpense.findFirst.mockResolvedValueOnce({ id: 'existing' });
            const d = await service.createExpense(G, A, dto());
            expect(d.id).toBe(G);
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('is idempotent on a P2002 race', async () => {
            prisma.$transaction.mockRejectedValueOnce({ code: 'P2002' });
            const d = await service.createExpense(G, A, dto());
            expect(d.id).toBe(G);
        });
        it('rejects exact shares that do not sum to the amount with 400', async () => {
            await expect(service.createExpense(G, A, dto({ splitType: 'exact', shares: [{ memberId: A, value: 10 }, { memberId: B, value: 10 }] }))).rejects.toBeInstanceOf(common_1.BadRequestException);
        });
        it('enforces the 5000 expense cap', async () => {
            prisma.groupExpense.count.mockResolvedValueOnce(groups_service_1.MAX_EXPENSES);
            await expect(service.createExpense(G, A, dto())).rejects.toBeInstanceOf(common_1.BadRequestException);
        });
        it('sends one coalesced push to other app-user members, never the actor', async () => {
            prisma.expenseGroupMember.findMany.mockImplementation(async ({ where }) => {
                if (where?.userId?.not === null)
                    return [{ userId: 'u-carol' }];
                if (where?.id?.in)
                    return members.filter((m) => where.id.in.includes(m.id));
                return members;
            });
            await service.createExpense(G, A, dto());
            await new Promise((r) => setImmediate(r));
            await new Promise((r) => setImmediate(r));
            expect(cache.setIfAbsent).toHaveBeenCalledWith(`grp:push:${G}:u-carol`, 600);
            expect(notifications.sendToUser).toHaveBeenCalledWith('u-carol', expect.any(Function), expect.any(Function), { groupId: G }, 'group_activity');
        });
        it('skips the push when coalesced', async () => {
            cache.setIfAbsent.mockResolvedValue(false);
            prisma.expenseGroupMember.findMany.mockImplementation(async ({ where }) => {
                if (where?.userId?.not === null)
                    return [{ userId: 'u-carol' }];
                if (where?.id?.in)
                    return members.filter((m) => where.id.in.includes(m.id));
                return members;
            });
            await service.createExpense(G, A, dto());
            await new Promise((r) => setImmediate(r));
            await new Promise((r) => setImmediate(r));
            expect(notifications.sendToUser).not.toHaveBeenCalled();
        });
    });
    describe('expenses by id are scoped to the group', () => {
        it('updateExpense 404s for an expense of another group', async () => {
            await expect(service.updateExpense(G, A, 'foreign-expense', { description: 'x' })).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpense.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'foreign-expense', groupId: G, deletedAt: null } }));
        });
        it('voidSettlement 404s for a settlement of another group', async () => {
            await expect(service.voidSettlement(G, A, 'foreign-s')).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupSettlement.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'foreign-s', groupId: G, voidedAt: null } }));
        });
        it('updateMember 404s for a foreign member id', async () => {
            await expect(service.updateMember(G, A, 'foreign-member', { displayName: 'x' })).rejects.toBeInstanceOf(common_1.NotFoundException);
        });
    });
    describe('createSettlement', () => {
        const dto = (over = {}) => ({
            clientRequestId: 'req-00000002',
            fromMemberId: B,
            toMemberId: A,
            amount: 30,
            ledgerVersion: 3,
            ...over,
        });
        it('records a settlement matching a current transfer, CAS-bumping the version', async () => {
            await service.createSettlement(G, B, dto());
            expect(prisma.expenseGroup.updateMany).toHaveBeenCalledWith({
                where: { id: G, ledgerVersion: 3 },
                data: { ledgerVersion: { increment: 1 } },
            });
            expect(prisma.groupSettlement.create).toHaveBeenCalled();
        });
        it('lets the receiver record it too', async () => {
            await service.createSettlement(G, A, dto());
            expect(prisma.groupSettlement.create).toHaveBeenCalled();
        });
        it('refuses an acting member who is neither from nor to', async () => {
            await expect(service.createSettlement(G, C, dto())).rejects.toBeInstanceOf(common_1.ForbiddenException);
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
        });
        it('records a partial payment, stored as sent', async () => {
            await service.createSettlement(G, B, dto({ amount: 12.5 }));
            expect(prisma.groupSettlement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ amount: 12.5, fromMemberId: B, toMemberId: A }) }));
        });
        it('clamps an amount within the cent of tolerance to the bound', async () => {
            await service.createSettlement(G, B, dto({ amount: 30.01 }));
            expect(prisma.groupSettlement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ amount: 30 }) }));
        });
        it('refuses paying more than is owed, before any write', async () => {
            const err = await service.createSettlement(G, B, dto({ amount: 30.02 })).catch((e) => e);
            expect(err).toBeInstanceOf(common_1.BadRequestException);
            expect(err.getResponse()).toMatchObject({ code: 'SETTLEMENT_EXCEEDS_BALANCE', reason: 'exceeds_balance' });
            await expect(service.createSettlement(G, B, dto({ amount: 1000 }))).rejects.toBeInstanceOf(common_1.BadRequestException);
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
        it('refuses a payment to someone who is not owed (no becoming a creditor by settling)', async () => {
            const err = await service.createSettlement(G, B, dto({ toMemberId: C, amount: 10 })).catch((e) => e);
            expect(err).toBeInstanceOf(common_1.BadRequestException);
            expect(err.getResponse()).toMatchObject({ code: 'SETTLEMENT_EXCEEDS_BALANCE', reason: 'not_creditor' });
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
        it('refuses a payment from someone who owes nothing (reversed direction)', async () => {
            const err = await service.createSettlement(G, A, dto({ fromMemberId: A, toMemberId: B })).catch((e) => e);
            expect(err).toBeInstanceOf(common_1.BadRequestException);
            expect(err.getResponse()).toMatchObject({ reason: 'not_debtor' });
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
        it('refuses an actor outside the pair even for a valid partial amount', async () => {
            await expect(service.createSettlement(G, C, dto({ amount: 5 }))).rejects.toBeInstanceOf(common_1.ForbiddenException);
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
        it('accepts a payment to a creditor who is not the suggested one', async () => {
            expenses.push({
                id: 'e2',
                paidByMemberId: C,
                amount: 60,
                date: new Date('2026-01-11'),
                shares: [
                    { memberId: A, shareAmount: 30 },
                    { memberId: B, shareAmount: 30 },
                ],
            });
            await service.createSettlement(G, B, dto({ toMemberId: C, amount: 25 }));
            expect(prisma.groupSettlement.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ toMemberId: C, amount: 25 }) }));
        });
        it('checks the stale version before the balance rule', async () => {
            await expect(service.createSettlement(G, B, dto({ amount: 1000, ledgerVersion: 2 }))).rejects.toBeInstanceOf(common_1.ConflictException);
        });
        it('rejects a foreign from/to member id', async () => {
            await expect(service.createSettlement(G, B, dto({ toMemberId: 'foreign-member' }))).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
        });
        it('answers 409 LEDGER_CHANGED on a stale version, without writing', async () => {
            await expect(service.createSettlement(G, B, dto({ ledgerVersion: 2 }))).rejects.toBeInstanceOf(common_1.ConflictException);
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
        it('answers 409 when the CAS loses the race inside the transaction', async () => {
            prisma.expenseGroup.updateMany.mockResolvedValueOnce({ count: 0 });
            await expect(service.createSettlement(G, B, dto())).rejects.toBeInstanceOf(common_1.ConflictException);
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
        });
        it('is idempotent on clientRequestId', async () => {
            prisma.groupSettlement.findFirst.mockResolvedValueOnce({ id: 's-existing' });
            await service.createSettlement(G, B, dto());
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
        });
        it('a replayed clientRequestId is a no-op even when its amount would now be refused', async () => {
            prisma.groupSettlement.findFirst.mockResolvedValueOnce({ id: 's-existing' });
            await service.createSettlement(G, B, dto({ amount: 1000 }));
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
    });
    describe('updateGroup', () => {
        it('locks the currency once an expense exists', async () => {
            await expect(service.updateGroup(G, A, { currencyCode: 'EUR' })).rejects.toBeInstanceOf(common_1.BadRequestException);
            expect(prisma.expenseGroup.update).not.toHaveBeenCalled();
        });
        it('allows a currency change while the group has no expenses', async () => {
            prisma.groupExpense.count.mockResolvedValueOnce(0);
            await service.updateGroup(G, A, { currencyCode: 'EUR' });
            expect(prisma.expenseGroup.update).toHaveBeenCalledWith({ where: { id: G }, data: { currencyCode: 'EUR' } });
        });
    });
    describe('archive / rotate / remove', () => {
        it('archive answers 409 with open balances unless forced', async () => {
            await expect(service.archive(G, A, false)).rejects.toBeInstanceOf(common_1.ConflictException);
            await service.archive(G, A, true);
            expect(prisma.expenseGroup.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'archived' }) }));
        });
        it('archive succeeds without force when balances are zero', async () => {
            expenses = [];
            await service.archive(G, A, false);
            expect(prisma.expenseGroup.update).toHaveBeenCalled();
        });
        it('rotate-link regenerates the token and clears every claim', async () => {
            const r = await service.rotateLink(G);
            expect(r.guestUrl).toMatch(/\/g\/[0-9a-f]{32}$/);
            expect(r.guestUrl).not.toContain('/g/tok');
            expect(prisma.expenseGroupMember.updateMany).toHaveBeenCalledWith({
                where: { groupId: G },
                data: { claimTokenHash: null, claimedAt: null },
            });
        });
        it('removing a member with a non-zero balance is 409', async () => {
            await expect(service.removeMember(G, A, B)).rejects.toBeInstanceOf(common_1.ConflictException);
        });
        it('the owner cannot remove self; a non-owner cannot remove someone else', async () => {
            await expect(service.removeMember(G, A, A)).rejects.toBeInstanceOf(common_1.BadRequestException);
            await expect(service.removeMember(G, C, B)).rejects.toBeInstanceOf(common_1.ForbiddenException);
        });
        it('payment info is self only', async () => {
            await expect(service.updateMember(G, A, B, { paymentMethod: 'blik', paymentHandle: '123' })).rejects.toBeInstanceOf(common_1.ForbiddenException);
        });
    });
    describe('caps', () => {
        it('refuses a 21st owned group', async () => {
            prisma.expenseGroup.count.mockResolvedValueOnce(groups_service_1.MAX_GROUPS_OWNED);
            await expect(service.createGroup('u-alice', 'Alice', { name: 'X', currencyCode: 'PLN' })).rejects.toBeInstanceOf(common_1.BadRequestException);
            expect(prisma.expenseGroup.create).not.toHaveBeenCalled();
        });
        it('refuses duplicate member names on create', async () => {
            await expect(service.createGroup('u-alice', 'Alice', { name: 'X', currencyCode: 'PLN', memberNames: ['bob', 'Bob'] })).rejects.toBeInstanceOf(common_1.BadRequestException);
        });
        it('refuses the 51st member', async () => {
            prisma.expenseGroupMember.count.mockResolvedValueOnce(50);
            await expect(service.addMember(G, A, { displayName: 'Dan' })).rejects.toBeInstanceOf(common_1.BadRequestException);
        });
    });
    describe('join', () => {
        it('404s on an unknown token or disabled guest access', async () => {
            prisma.expenseGroup.findUnique.mockResolvedValueOnce(null);
            await expect(service.join('u-x', { guestToken: 'nope-nope' })).rejects.toBeInstanceOf(common_1.NotFoundException);
            group.guestAccess = false;
            await expect(service.join('u-x', { guestToken: 'tok-tok-tok' })).rejects.toBeInstanceOf(common_1.NotFoundException);
        });
        it('loses the claim race with 409', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroupMember.updateMany.mockResolvedValueOnce({ count: 0 });
            await expect(service.join('u-x', { guestToken: 'tok-tok-tok', memberId: B })).rejects.toBeInstanceOf(common_1.ConflictException);
        });
        describe('a removed member', () => {
            const removed = (over) => {
                members[0] = mkMember(A, 'u-x', { removedAt: new Date(), ...over });
                prisma.expenseGroupMember.findFirst.mockImplementation(async ({ where }) => where.userId === 'u-x' ? members[0] : null);
            };
            it('removed by the owner gets 403 GROUP_REMOVED and is NOT un-removed', async () => {
                removed({ removedByOwner: true });
                await expect(service.join('u-x', { guestToken: 'tok-tok-tok' })).rejects.toMatchObject({
                    status: 403,
                    response: { code: 'GROUP_REMOVED' },
                });
                expect(prisma.expenseGroupMember.update).not.toHaveBeenCalled();
            });
            it('who left on their own may rejoin through the member-cap check, in a transaction', async () => {
                removed({ removedByOwner: false });
                prisma.expenseGroupMember.count.mockResolvedValue(3);
                jest.spyOn(service, 'getDetail').mockResolvedValue({});
                await service.join('u-x', { guestToken: 'tok-tok-tok' });
                expect(prisma.$transaction).toHaveBeenCalled();
                expect(prisma.expenseGroup.update).toHaveBeenCalled();
                expect(prisma.expenseGroupMember.update).toHaveBeenCalledWith({
                    where: { id: A },
                    data: { removedAt: null, removedByOwner: false, claimedAt: expect.any(Date) },
                });
            });
            it('who left on their own is refused when the group is full (50)', async () => {
                removed({ removedByOwner: false });
                prisma.expenseGroupMember.count.mockResolvedValue(50);
                await expect(service.join('u-x', { guestToken: 'tok-tok-tok' })).rejects.toMatchObject({
                    response: { code: 'GROUP_MEMBER_LIMIT' },
                });
                expect(prisma.expenseGroupMember.update).not.toHaveBeenCalled();
            });
            it('who left on their own is refused when the group is archived', async () => {
                removed({ removedByOwner: false });
                group.status = 'archived';
                await expect(service.join('u-x', { guestToken: 'tok-tok-tok' })).rejects.toMatchObject({
                    status: 403,
                    response: { code: 'GROUP_ARCHIVED' },
                });
                expect(prisma.expenseGroupMember.update).not.toHaveBeenCalled();
            });
        });
        it('a new member goes through the locked, transactional member cap', async () => {
            const order = [];
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroup.update.mockImplementation(async () => void order.push('lock'));
            prisma.expenseGroupMember.count.mockImplementation(async () => {
                order.push('count');
                return 3;
            });
            prisma.expenseGroupMember.create.mockImplementation(async () => {
                order.push('create');
                return { id: 'm-new' };
            });
            jest.spyOn(service, 'getDetail').mockResolvedValue({});
            await service.join('u-x', { guestToken: 'tok-tok-tok', displayName: 'Dan' });
            expect(order).toEqual(['lock', 'count', 'create']);
        });
    });
    describe('join: claim and provenance (ABA-647)', () => {
        it('picking a placeholder someone else just claimed is a 409 MEMBER_TAKEN', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroupMember.updateMany.mockResolvedValueOnce({ count: 0 });
            await expect(service.join('u-x', { guestToken: 'tok-tok-tok', memberId: B })).rejects.toMatchObject({
                response: { code: 'MEMBER_TAKEN' },
                status: 409,
            });
        });
        it('claims atomically (only an unclaimed, live, user-less row) and records app_link', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            jest.spyOn(service, 'getDetail').mockResolvedValue({});
            await service.join('u-x', { guestToken: 'tok-tok-tok', memberId: B });
            const arg = prisma.expenseGroupMember.updateMany.mock.calls[0][0];
            expect(arg.where).toMatchObject({ id: B, groupId: G, userId: null, claimTokenHash: null, removedAt: null });
            expect(arg.data).toMatchObject({ userId: 'u-x', joinedVia: 'app_link' });
        });
        it('a brand-new app member is app_link, a guest-page member is guest', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroupMember.create.mockResolvedValue({ id: 'm-new' });
            jest.spyOn(service, 'getDetail').mockResolvedValue({});
            await service.join('u-x', { guestToken: 'tok-tok-tok', displayName: 'Dan' });
            expect(prisma.expenseGroupMember.create.mock.calls[0][0].data.joinedVia).toBe('app_link');
            await service.createMember(G, 'Eve', null, 'hash');
            expect(prisma.expenseGroupMember.create.mock.calls[1][0].data.joinedVia).toBe('guest');
            await service.createMember(G, 'Fay', null);
            expect(prisma.expenseGroupMember.create.mock.calls[2][0].data.joinedVia).toBe('placeholder');
        });
        it('createGroup marks the owner and the placeholders', async () => {
            prisma.expenseGroup.count.mockResolvedValue(0);
            prisma.expenseGroup.create = jest.fn(async () => ({ id: G, members: [{ id: A, userId: 'u-alice' }] }));
            jest.spyOn(service, 'getDetail').mockResolvedValue({});
            await service.createGroup('u-alice', 'Alice', { name: 'Flat', currencyCode: 'PLN', memberNames: ['Bob'] });
            const created = prisma.expenseGroup.create.mock.calls[0][0].data.members.create;
            expect(created.map((m) => m.joinedVia)).toEqual(['owner', 'placeholder']);
        });
    });
    describe('preview (ABA-647)', () => {
        it('answers one identical 404 for malformed, unknown and guest-access-off tokens', async () => {
            const errs = [];
            for (const t of ['x', 'unknown-token']) {
                if (t === 'unknown-token')
                    prisma.expenseGroup.findUnique.mockResolvedValueOnce(null);
                errs.push(await service.preview('u-x', t).catch((e) => e));
            }
            group.guestAccess = false;
            errs.push(await service.preview('u-x', 'tok-tok-tok').catch((e) => e));
            for (const e of errs)
                expect(e).toBeInstanceOf(common_1.NotFoundException);
            expect(new Set(errs.map((e) => JSON.stringify(e.getResponse()))).size).toBe(1);
        });
        it('lists only unclaimed live placeholders, id + displayName only', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroupMember.findMany.mockResolvedValueOnce([{ id: B, displayName: 'Bob' }]);
            const res = await service.preview('u-x', 'tok-tok-tok');
            expect(prisma.expenseGroupMember.findMany.mock.calls[0][0].where).toEqual({
                groupId: G,
                userId: null,
                claimTokenHash: null,
                removedAt: null,
            });
            expect(res).toEqual({
                groupName: 'Flat',
                emoji: null,
                currencyCode: 'PLN',
                status: 'active',
                alreadyMember: false,
                unclaimed: [{ id: B, displayName: 'Bob' }],
            });
        });
        it('detects an existing live membership and returns the member id', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(mkMember(C, 'u-carol'));
            prisma.expenseGroupMember.findMany.mockResolvedValueOnce([]);
            const res = await service.preview('u-carol', 'tok-tok-tok');
            expect(res.alreadyMember).toBe(true);
            expect(res.myMemberId).toBe(C);
            expect(res.groupId).toBeTruthy();
        });
        it('a removed membership is not "already a member"', async () => {
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(mkMember(C, 'u-carol', { removedAt: new Date() }));
            prisma.expenseGroupMember.findMany.mockResolvedValueOnce([]);
            const res = await service.preview('u-carol', 'tok-tok-tok');
            expect(res.alreadyMember).toBe(false);
            expect(res.myMemberId).toBeUndefined();
            expect(res.groupId).toBeUndefined();
        });
        it('an archived group is previewed but marked archived', async () => {
            group.status = 'archived';
            prisma.expenseGroupMember.findFirst.mockResolvedValueOnce(null);
            prisma.expenseGroupMember.findMany.mockResolvedValueOnce([]);
            expect((await service.preview('u-x', 'tok-tok-tok')).status).toBe('archived');
        });
    });
    describe('ledger writers lock the group row first (ABA-657 review)', () => {
        const removeDuringLock = (id) => prisma.expenseGroup.update.mockImplementation(async () => {
            members.find((m) => m.id === id).removedAt = new Date();
            return group;
        });
        const exp = {
            id: 'e1',
            groupId: G,
            description: 'x',
            amount: 90,
            date: new Date('2026-01-10'),
            deletedAt: null,
            itemized: false,
            splitType: 'equal',
            createdByMemberId: A,
            paidByMemberId: A,
            originalAmount: null,
            originalCurrency: null,
            fxRate: null,
            shares: [
                { memberId: A, shareValue: null, shareAmount: 45 },
                { memberId: B, shareValue: null, shareAmount: 45 },
            ],
        };
        const createDto = {
            clientRequestId: 'req-00000009',
            description: 'Groceries',
            amount: 60,
            date: '2026-01-12',
            paidByMemberId: A,
            splitType: 'equal',
            shares: [{ memberId: A }, { memberId: B }],
        };
        it('createExpense: a share holder removed after validation fails under the lock, nothing is written', async () => {
            removeDuringLock(B);
            await expect(service.createExpense(G, A, createDto)).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('createExpense: a payer removed after validation fails under the lock', async () => {
            removeDuringLock(C);
            await expect(service.createExpense(G, A, { ...createDto, paidByMemberId: C })).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('createExpense: takes the lock before the liveness check and the insert, and bumps once', async () => {
            await service.createExpense(G, A, createDto);
            const lock = prisma.expenseGroup.update.mock.invocationCallOrder[0];
            expect(lock).toBeLessThan(prisma.groupExpense.create.mock.invocationCallOrder[0]);
            expect(prisma.expenseGroup.update).toHaveBeenCalledTimes(1);
            expect(prisma.expenseGroup.update).toHaveBeenCalledWith(expect.objectContaining({ data: { ledgerVersion: { increment: 1 } } }));
        });
        it('createExpense (the bot and guest path): an archived group is refused under the lock', async () => {
            prisma.expenseGroup.update.mockImplementation(async () => ({ ...group, status: 'archived' }));
            await expect(service.createExpense(G, A, createDto)).rejects.toMatchObject({ status: 403, response: { code: 'GROUP_ARCHIVED' } });
            expect(prisma.groupExpense.create).not.toHaveBeenCalled();
        });
        it('updateExpense: a share holder merged away after validation fails under the lock', async () => {
            prisma.groupExpense.findFirst.mockResolvedValue(exp);
            removeDuringLock(B);
            await expect(service.updateExpense(G, A, 'e1', { description: 'y' })).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupExpenseShare.deleteMany).not.toHaveBeenCalled();
            expect(prisma.groupExpense.update).not.toHaveBeenCalled();
        });
        it('deleteExpense and voidSettlement take the group lock first', async () => {
            prisma.groupExpense.findFirst.mockResolvedValue({ id: 'e1', createdByMemberId: A, paidByMemberId: A });
            await service.deleteExpense(G, A, 'e1');
            expect(prisma.expenseGroup.update.mock.invocationCallOrder[0]).toBeLessThan(prisma.groupExpense.update.mock.invocationCallOrder[0]);
            prisma.expenseGroup.update.mockClear();
            prisma.groupSettlement.findFirst.mockResolvedValue({ id: 's1', recordedByMemberId: A, toMemberId: A });
            await service.voidSettlement(G, A, 's1');
            expect(prisma.expenseGroup.update.mock.invocationCallOrder[0]).toBeLessThan(prisma.groupSettlement.update.mock.invocationCallOrder[0]);
            prisma.expenseGroup.update.mockImplementation(async () => ({ ...group, status: 'archived' }));
            await expect(service.voidSettlement(G, A, 's1')).rejects.toMatchObject({ status: 403 });
        });
        it('createSettlement: a party removed between the CAS and the write fails, nothing recorded', async () => {
            prisma.expenseGroup.updateMany.mockImplementation(async () => {
                members.find((m) => m.id === A).removedAt = new Date();
                return { count: 1 };
            });
            await expect(service.createSettlement(G, B, { clientRequestId: 'req-00000003', fromMemberId: B, toMemberId: A, amount: 30, ledgerVersion: 3 })).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(prisma.groupSettlement.create).not.toHaveBeenCalled();
        });
        it('removeMember: a balance created after the pre-checks is caught under the lock', async () => {
            expenses = [];
            prisma.expenseGroup.update.mockImplementation(async () => {
                expenses = [{ id: 'e2', paidByMemberId: A, amount: 60, date: new Date(), shares: [{ memberId: A, shareAmount: 30 }, { memberId: B, shareAmount: 30 }] }];
                return group;
            });
            await expect(service.removeMember(G, A, B)).rejects.toMatchObject({ status: 409, response: { code: 'NONZERO_BALANCE' } });
            expect(prisma.expenseGroupMember.update).not.toHaveBeenCalled();
        });
    });
    describe('member removal and the atomic cap', () => {
        it('records removedByOwner=true when the owner removes someone, false for a self-leave', async () => {
            expenses = [];
            await service.removeMember(G, A, B);
            expect(prisma.expenseGroupMember.update).toHaveBeenLastCalledWith({
                where: { id: B },
                data: expect.objectContaining({ removedByOwner: true }),
            });
            await service.removeMember(G, C, C);
            expect(prisma.expenseGroupMember.update).toHaveBeenLastCalledWith({
                where: { id: C },
                data: expect.objectContaining({ removedByOwner: false }),
            });
        });
        it('addMember takes the group row lock inside one $transaction before counting', async () => {
            const order = [];
            prisma.expenseGroup.update.mockImplementation(async () => void order.push('lock'));
            prisma.expenseGroupMember.count.mockImplementation(async () => {
                order.push('count');
                return 3;
            });
            prisma.expenseGroupMember.create.mockImplementation(async ({ data }) => {
                order.push('create');
                return mkMember('m-new', null, data);
            });
            await service.addMember(G, A, { displayName: 'Dan' });
            expect(prisma.$transaction).toHaveBeenCalledTimes(1);
            expect(order).toEqual(['lock', 'count', 'create']);
        });
        it('a duplicate name still maps to MEMBER_NAME_TAKEN through the transaction', async () => {
            prisma.expenseGroupMember.create.mockRejectedValue({ code: 'P2002' });
            await expect(service.addMember(G, A, { displayName: 'Dan' })).rejects.toBeInstanceOf(common_1.ConflictException);
        });
    });
    describe('budget mirror hooks (ABA-660)', () => {
        let mirror;
        beforeEach(() => {
            mirror = { afterLedgerWrite: jest.fn(), teardownGroup: jest.fn(async () => undefined) };
            service = new groups_service_1.GroupsService(prisma, cache, notifications, { getRates: jest.fn() }, undefined, mirror);
        });
        it('reconciles after every committed ledger write', async () => {
            await service.createExpense(G, A, {
                clientRequestId: 'req-00000010',
                description: 'Groceries',
                amount: 60,
                date: '2026-01-12',
                paidByMemberId: A,
                splitType: 'equal',
                shares: [{ memberId: A }, { memberId: B }],
            });
            prisma.groupExpense.findFirst.mockResolvedValue({
                id: 'e1', groupId: G, description: 'x', amount: 90, date: new Date('2026-01-10'), paidByMemberId: A,
                createdByMemberId: A, splitType: 'equal', itemized: false, shares: [{ memberId: A }, { memberId: B }, { memberId: C }],
            });
            await service.updateExpense(G, A, 'e1', { description: 'y' });
            await service.deleteExpense(G, A, 'e1');
            await service.createSettlement(G, B, { clientRequestId: 'req-00000011', fromMemberId: B, toMemberId: A, amount: 30, ledgerVersion: 3 });
            prisma.groupSettlement.findFirst.mockResolvedValue({ id: 's1', recordedByMemberId: A, toMemberId: A });
            await service.voidSettlement(G, A, 's1');
            expect(mirror.afterLedgerWrite).toHaveBeenCalledTimes(5);
            expect(mirror.afterLedgerWrite.mock.calls.every((c) => c[0] === G)).toBe(true);
        });
        it('not for a refused write or a replay', async () => {
            prisma.groupExpense.findFirst.mockResolvedValue({ id: 'dup' });
            await service.createExpense(G, A, { clientRequestId: 'req-00000012' });
            await expect(service.createSettlement(G, B, { clientRequestId: 'req-00000013', fromMemberId: B, toMemberId: A, amount: 999, ledgerVersion: 3 })).rejects.toBeInstanceOf(common_1.BadRequestException);
            expect(mirror.afterLedgerWrite).not.toHaveBeenCalled();
        });
        it('a group delete tears every mirror down first, in the same transaction', async () => {
            await service.deleteGroup(G);
            expect(prisma.$transaction).toHaveBeenCalled();
            expect(mirror.teardownGroup).toHaveBeenCalledWith(prisma, G);
            expect(mirror.teardownGroup.mock.invocationCallOrder[0]).toBeLessThan(prisma.expenseGroup.delete.mock.invocationCallOrder[0]);
        });
    });
});
//# sourceMappingURL=groups.service.spec.js.map