"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const groups_service_1 = require("./groups.service");
const group_items_service_1 = require("./group-items.service");
const group_guest_service_1 = require("./group-guest.service");
const group_owner_guard_1 = require("./guards/group-owner.guard");
const G = 'g-1';
const OTHER_G = 'g-2';
const TOKEN = 'a'.repeat(32);
const OWNER = 'm-owner';
const ANN = 'm-ann';
const BO = 'm-bo';
const PH = 'm-ph';
const APP = 'm-app';
const GONE = 'm-gone';
const FOREIGN = 'm-foreign';
const ANN_SECRET = 'b'.repeat(32);
const BO_SECRET = 'c'.repeat(32);
function matches(row, where = {}) {
    return Object.entries(where).every(([k, v]) => {
        if (v === undefined)
            return true;
        if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
            if ('in' in v)
                return v.in.includes(row[k]);
            if ('not' in v)
                return row[k] !== v.not;
            return true;
        }
        return (row[k] ?? null) === v;
    });
}
function mkMember(id, over = {}) {
    return {
        id,
        groupId: G,
        userId: null,
        displayName: id.replace('m-', ''),
        nameKey: id.replace('m-', ''),
        claimTokenHash: null,
        claimedAt: null,
        paymentMethod: null,
        paymentHandle: null,
        removedAt: null,
        createdAt: new Date('2026-01-01'),
        ...over,
    };
}
describe('Group claim reset (ABA-651)', () => {
    let members;
    let events;
    let group;
    let store;
    let prisma;
    let cache;
    let groups;
    let guest;
    beforeEach(() => {
        group = {
            id: G,
            name: 'Flat',
            emoji: null,
            currencyCode: 'PLN',
            ownerUserId: 'u-owner',
            guestToken: TOKEN,
            guestAccess: true,
            status: 'active',
            ledgerVersion: 4,
        };
        members = [
            mkMember(OWNER, { userId: 'u-owner' }),
            mkMember(ANN, { claimTokenHash: (0, group_guest_service_1.sha256Hex)(ANN_SECRET), claimedAt: new Date('2026-02-01'), paymentMethod: 'blik', paymentHandle: '+48 600 100 200' }),
            mkMember(BO, { claimTokenHash: (0, group_guest_service_1.sha256Hex)(BO_SECRET), claimedAt: new Date('2026-02-01'), paymentMethod: 'revolut', paymentHandle: '@bo' }),
            mkMember(PH),
            mkMember(APP, { userId: 'u-app' }),
            mkMember(GONE, { claimTokenHash: (0, group_guest_service_1.sha256Hex)('d'.repeat(32)), removedAt: new Date('2026-03-01') }),
            mkMember(FOREIGN, { groupId: OTHER_G, claimTokenHash: (0, group_guest_service_1.sha256Hex)('e'.repeat(32)) }),
        ];
        events = [];
        store = new Map();
        prisma = {
            expenseGroup: {
                findUnique: jest.fn(async ({ where }) => (where.id ? where.id === group.id : where.guestToken === group.guestToken) ? { ...group } : null),
                count: jest.fn(async () => 0),
                updateMany: jest.fn(async () => ({ count: 0 })),
            },
            expenseGroupMember: {
                findFirst: jest.fn(async ({ where }) => {
                    const m = members.find((r) => matches(r, where));
                    return m ? { ...m } : null;
                }),
                findMany: jest.fn(async ({ where } = {}) => members.filter((r) => matches(r, where)).map((r) => ({ ...r }))),
                updateMany: jest.fn(async ({ where, data }) => {
                    const hit = members.filter((r) => matches(r, where));
                    hit.forEach((r) => Object.assign(r, data));
                    return { count: hit.length };
                }),
            },
            groupMemberEvent: {
                create: jest.fn(async ({ data }) => {
                    events.push(data);
                    return data;
                }),
                findMany: jest.fn(async () => []),
            },
            groupExpense: { findMany: jest.fn(async () => []) },
            groupSettlement: { findMany: jest.fn(async () => []) },
            $transaction: jest.fn(async (fn) => fn(prisma)),
        };
        cache = {
            set: jest.fn(async (k, v) => void store.set(k, v)),
            get: jest.fn(async (k) => store.get(k) ?? null),
            getAndDelete: jest.fn(async (k) => {
                const v = store.get(k) ?? null;
                store.delete(k);
                return v;
            }),
            setIfAbsent: jest.fn(async () => true),
            incrementWindow: jest.fn(async () => 1),
        };
        groups = new groups_service_1.GroupsService(prisma, cache, { sendToUser: jest.fn() }, { getRates: jest.fn() });
        guest = new group_guest_service_1.GroupGuestService(prisma, cache, groups, new group_items_service_1.GroupItemsService(prisma, groups, cache));
    });
    const guestGroup = () => ({ id: G, guestToken: TOKEN, name: 'Flat', emoji: null, currencyCode: 'PLN', status: 'active', ledgerVersion: 4 });
    const row = (id) => members.find((m) => m.id === id);
    describe('authorization', () => {
        const ctx = (req) => ({ switchToHttp: () => ({ getRequest: () => req }) });
        it('GroupOwnerGuard refuses a member who is not the owner', () => {
            const req = { user: { id: 'u-app' }, groupMember: { id: APP, userId: 'u-app', group: { id: G, ownerUserId: 'u-owner', status: 'active' } } };
            expect(() => new group_owner_guard_1.GroupOwnerGuard().canActivate(ctx(req))).toThrow(common_1.ForbiddenException);
        });
        it('GroupOwnerGuard refuses everyone on an orphaned group', () => {
            const req = { user: { id: 'u-owner' }, groupMember: { id: OWNER, userId: 'u-owner', group: { id: G, ownerUserId: null, status: 'active' } } };
            expect(() => new group_owner_guard_1.GroupOwnerGuard().canActivate(ctx(req))).toThrow(common_1.ForbiddenException);
        });
    });
    describe('resetClaim', () => {
        it('clears only the target claim and keeps the row, its name and its history', async () => {
            const before = members.map((m) => ({ ...m }));
            const out = await groups.resetClaim(G, OWNER, ANN);
            expect(out).toEqual(expect.objectContaining({ id: ANN, displayName: 'ann', isClaimed: false, isAppUser: false, removedAt: null }));
            expect(row(ANN)).toEqual({
                ...before.find((m) => m.id === ANN),
                claimTokenHash: null,
                claimedAt: null,
                paymentMethod: null,
                paymentHandle: null,
            });
            for (const m of before.filter((x) => x.id !== ANN))
                expect(row(m.id)).toEqual(m);
            expect(prisma.expenseGroup.updateMany).not.toHaveBeenCalled();
        });
        it('clears the previous claimant\'s payout details in the same write, so the next claimer inherits none, and leaves other members\' alone', async () => {
            await groups.resetClaim(G, OWNER, ANN);
            const call = prisma.expenseGroupMember.updateMany.mock.calls.find((c) => c[0].where.id === ANN)[0];
            expect(call.data).toEqual({ claimTokenHash: null, claimedAt: null, paymentMethod: null, paymentHandle: null });
            expect(prisma.$transaction).toHaveBeenCalledTimes(1);
            expect(row(ANN)).toEqual(expect.objectContaining({ paymentMethod: null, paymentHandle: null }));
            expect(row(BO)).toEqual(expect.objectContaining({ paymentMethod: 'revolut', paymentHandle: '@bo' }));
        });
        it('writes a claim_reset event in the same transaction', async () => {
            await groups.resetClaim(G, OWNER, ANN);
            expect(prisma.$transaction).toHaveBeenCalledTimes(1);
            expect(events).toEqual([
                { groupId: G, kind: 'claim_reset', actorMemberId: OWNER, subjectMemberId: ANN, targetMemberId: null, subjectName: 'ann' },
            ]);
        });
        it('the old cookie no longer identifies anyone; other guests are unaffected', async () => {
            expect(await guest.identify(guestGroup(), ANN_SECRET)).toEqual(expect.objectContaining({ id: ANN }));
            await groups.resetClaim(G, OWNER, ANN);
            expect(await guest.identify(guestGroup(), ANN_SECRET)).toBeNull();
            expect(await guest.restore(guestGroup(), ANN_SECRET)).toBe(false);
            expect(await guest.identify(guestGroup(), BO_SECRET)).toEqual(expect.objectContaining({ id: BO }));
        });
        it('the name becomes claimable again from the guest page', async () => {
            expect(await guest.join(guestGroup(), { memberId: ANN })).toEqual({ flash: 'taken' });
            await groups.resetClaim(G, OWNER, ANN);
            const res = await guest.join(guestGroup(), { memberId: ANN });
            expect(res).toEqual({ secret: expect.stringMatching(/^[a-f0-9]{32}$/) });
            const secret = res.secret;
            expect(await guest.identify(guestGroup(), secret)).toEqual(expect.objectContaining({ id: ANN }));
        });
        it('an outstanding link code minted under the reset claim no longer redeems (410)', async () => {
            const actor = await guest.identify(guestGroup(), ANN_SECRET);
            const code = await guest.mintLinkCode(guestGroup(), actor);
            expect(code).toMatch(/^[a-f0-9]{32}$/);
            await groups.resetClaim(G, OWNER, ANN);
            await expect(groups.linkGuest('u-thief', code)).rejects.toMatchObject({
                status: 410,
                response: { code: 'LINK_CODE_INVALID' },
            });
            expect(row(ANN).userId).toBeNull();
        });
        it('a code from the old claim fails even after the name is re-claimed by a new device', async () => {
            const actor = await guest.identify(guestGroup(), ANN_SECRET);
            const code = await guest.mintLinkCode(guestGroup(), actor);
            await groups.resetClaim(G, OWNER, ANN);
            await guest.join(guestGroup(), { memberId: ANN });
            await expect(groups.linkGuest('u-thief', code)).rejects.toBeInstanceOf(common_1.GoneException);
            expect(row(ANN).userId).toBeNull();
        });
        it('a code minted by the NEW claim still works (the reset is not a permanent block)', async () => {
            await groups.resetClaim(G, OWNER, ANN);
            const { secret } = (await guest.join(guestGroup(), { memberId: ANN }));
            const actor = await guest.identify(guestGroup(), secret);
            const code = await guest.mintLinkCode(guestGroup(), actor);
            await groups.linkGuest('u-ann', code).catch(() => undefined);
            expect(row(ANN).userId).toBe('u-ann');
            expect(row(ANN).claimTokenHash).toBeNull();
        });
        it('refuses an app-user member with 404 (their identity is the JWT)', async () => {
            await expect(groups.resetClaim(G, OWNER, APP)).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(events).toHaveLength(0);
        });
        it('refuses an unclaimed placeholder with 409 NOT_CLAIMED and writes nothing', async () => {
            await expect(groups.resetClaim(G, OWNER, PH)).rejects.toMatchObject({ status: 409, response: { code: 'NOT_CLAIMED' } });
            expect(prisma.$transaction).not.toHaveBeenCalled();
            expect(events).toHaveLength(0);
        });
        it('refuses a removed member with 404', async () => {
            await expect(groups.resetClaim(G, OWNER, GONE)).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(row(GONE).claimTokenHash).not.toBeNull();
        });
        it('refuses a member of another group with 404 (IDOR), leaving that claim intact', async () => {
            const hash = row(FOREIGN).claimTokenHash;
            await expect(groups.resetClaim(G, OWNER, FOREIGN)).rejects.toBeInstanceOf(common_1.NotFoundException);
            expect(row(FOREIGN).claimTokenHash).toBe(hash);
            expect(events).toHaveLength(0);
        });
        it('a second reset of the same member is 409 NOT_CLAIMED', async () => {
            await groups.resetClaim(G, OWNER, ANN);
            await expect(groups.resetClaim(G, OWNER, ANN)).rejects.toBeInstanceOf(common_1.ConflictException);
            expect(events).toHaveLength(1);
        });
        it('loses a race cleanly: the CAS on the read hash matches nothing, so no event is written', async () => {
            const realFindFirst = prisma.expenseGroupMember.findFirst;
            prisma.expenseGroupMember.findFirst = jest.fn(async (args) => {
                const r = await realFindFirst(args);
                row(ANN).claimTokenHash = null;
                return r;
            });
            await expect(groups.resetClaim(G, OWNER, ANN)).rejects.toMatchObject({ status: 409, response: { code: 'NOT_CLAIMED' } });
            expect(events).toHaveLength(0);
        });
    });
});
//# sourceMappingURL=group-claim-reset.spec.js.map