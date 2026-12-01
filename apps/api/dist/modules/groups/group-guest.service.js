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
var GroupGuestService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_MEMBERS = exports.GroupGuestService = exports.csrfFor = exports.isValidSecret = exports.sha256Hex = exports.GUEST_PAGE_ACTIVITY = exports.LINK_CODE_TTL_SECONDS = exports.WRITE_WINDOW_MS = exports.JOIN_CEILING = exports.MEMBER_WRITE_CEILING = exports.WRITE_CEILING = exports.GUEST_COOKIE_MAX_AGE_SECONDS = exports.GUEST_COOKIE = void 0;
exports.isTrustedRequestOrigin = isTrustedRequestOrigin;
exports.verifyCsrf = verifyCsrf;
exports.cleanText = cleanText;
exports.parseAmount = parseAmount;
exports.parseDate = parseDate;
exports.flashFor = flashFor;
exports.readCookie = readCookie;
exports.buildSetCookie = buildSetCookie;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const guest_page_1 = require("../receipt-split/helpers/guest-page");
const groups_service_1 = require("./groups.service");
Object.defineProperty(exports, "MAX_MEMBERS", { enumerable: true, get: function () { return groups_service_1.MAX_MEMBERS; } });
const dto_1 = require("./dto");
const group_ledger_1 = require("./group-ledger");
const group_fx_1 = require("./group-fx");
const group_items_service_1 = require("./group-items.service");
exports.GUEST_COOKIE = 'abg_m';
exports.GUEST_COOKIE_MAX_AGE_SECONDS = 34_560_000;
exports.WRITE_CEILING = 200;
exports.MEMBER_WRITE_CEILING = 60;
exports.JOIN_CEILING = 30;
exports.WRITE_WINDOW_MS = 3_600_000;
exports.LINK_CODE_TTL_SECONDS = 600;
exports.GUEST_PAGE_ACTIVITY = 50;
const SECRET_RE = /^[a-f0-9]{32}$/;
const RID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const CLAIM_KEY_RE = /^([lc])_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const MAX_CLAIM_KEYS = 200;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const guestLinkBase = () => process.env.APP_PUBLIC_URL || 'https://api.ai-budget.pl';
function isTrustedRequestOrigin(headers) {
    const one = (v) => (Array.isArray(v) ? v[0] : v);
    const site = one(headers['sec-fetch-site']);
    if (site !== undefined)
        return site === 'same-origin';
    const origin = one(headers.origin);
    if (origin === undefined)
        return true;
    let parsed;
    try {
        parsed = new URL(origin);
    }
    catch {
        return false;
    }
    let own = null;
    try {
        own = new URL(guestLinkBase()).origin;
    }
    catch {
        own = null;
    }
    const host = one(headers.host);
    return parsed.origin === own || (!!host && parsed.host === host);
}
const sha256Hex = (v) => (0, crypto_1.createHash)('sha256').update(v).digest('hex');
exports.sha256Hex = sha256Hex;
const isValidSecret = (v) => typeof v === 'string' && SECRET_RE.test(v);
exports.isValidSecret = isValidSecret;
const csrfFor = (secret) => (0, exports.sha256Hex)(`grp-csrf:${secret}`);
exports.csrfFor = csrfFor;
function verifyCsrf(secret, supplied) {
    if (typeof supplied !== 'string')
        return false;
    const expected = Buffer.from((0, exports.csrfFor)(secret));
    const got = Buffer.from(supplied);
    if (expected.length !== got.length)
        return false;
    return (0, crypto_1.timingSafeEqual)(expected, got);
}
function cleanText(v, max) {
    if (typeof v !== 'string')
        return null;
    const t = v.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();
    if (t.length < 1 || t.length > max)
        return null;
    return t;
}
function parseAmount(v) {
    if (typeof v !== 'string')
        return null;
    const t = v.trim().replace(',', '.');
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(t))
        return null;
    const n = Number(t);
    return n >= 0.01 && n <= 1_000_000 ? n : null;
}
function parseDate(v, today) {
    const t = typeof v === 'string' && v.trim() ? v.trim() : today;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t))
        return null;
    const d = new Date(`${t}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t ? null : t;
}
const str = (v) => (typeof v === 'string' ? v : null);
function flashFor(e) {
    if (e instanceof common_1.NotFoundException)
        return '';
    if (e instanceof common_1.ConflictException) {
        const code = e.getResponse()?.code;
        if (code === 'LEDGER_CHANGED')
            return 'changed';
        if (code === 'CLAIMS_CLOSED')
            return 'claimsclosed';
        if (code === 'MEMBER_NAME_TAKEN')
            return 'nameclash';
        return 'invalid';
    }
    if (e instanceof common_1.ForbiddenException)
        return 'forbidden';
    if (e instanceof common_1.BadRequestException) {
        const code = e.getResponse()?.code;
        if (code === 'EXPENSE_LIMIT' || code === 'GROUP_MEMBER_LIMIT')
            return 'limit';
        if (code === 'SETTLEMENT_EXCEEDS_BALANCE')
            return 'toomuch';
        if (code === 'FX_RATE_UNAVAILABLE')
            return 'norate';
        return 'invalid';
    }
    if (e instanceof common_1.HttpException) {
        const st = e.getStatus();
        return st === 429 || st === 503 ? 'busy' : 'invalid';
    }
    throw e;
}
let GroupGuestService = GroupGuestService_1 = class GroupGuestService {
    constructor(prisma, cache, groups, items) {
        this.prisma = prisma;
        this.cache = cache;
        this.groups = groups;
        this.items = items;
        this.logger = new common_1.Logger(GroupGuestService_1.name);
    }
    async findGroup(token) {
        if (typeof token !== 'string' || token.length < 8 || token.length > 128)
            return null;
        const g = await this.prisma.expenseGroup.findUnique({
            where: { guestToken: token },
            select: {
                id: true,
                guestToken: true,
                name: true,
                emoji: true,
                currencyCode: true,
                status: true,
                guestAccess: true,
                ledgerVersion: true,
            },
        });
        if (!g || !g.guestAccess)
            return null;
        const { guestAccess: _ga, ...rest } = g;
        return rest;
    }
    async identify(group, secret) {
        if (!(0, exports.isValidSecret)(secret))
            return null;
        const m = await this.prisma.expenseGroupMember.findFirst({
            where: { groupId: group.id, claimTokenHash: (0, exports.sha256Hex)(secret), removedAt: null },
            select: { id: true, displayName: true },
        });
        return m ? { id: m.id, name: m.displayName, secret } : null;
    }
    async charge(key, limit) {
        try {
            const hits = await this.cache.incrementWindow(key, exports.WRITE_WINDOW_MS);
            return hits > limit ? 'busy' : 'ok';
        }
        catch (e) {
            this.logger.warn(`guest ceiling unavailable for ${key}: ${e.message}`);
            return 'unavailable';
        }
    }
    async checkWriteCeiling(groupId, memberId) {
        const mine = await this.charge(`grp:w:${groupId}:${memberId}`, exports.MEMBER_WRITE_CEILING);
        if (mine !== 'ok')
            return mine;
        return this.charge(`grp:w:${groupId}`, exports.WRITE_CEILING);
    }
    async checkJoinCeiling(groupId) {
        return this.charge(`grp:j:${groupId}`, exports.JOIN_CEILING);
    }
    async buildPage(group, actor, opts) {
        const [state, allMembers, activity, openReceipts] = await Promise.all([
            this.groups.loadState(group.id),
            this.prisma.expenseGroupMember.findMany({
                where: { groupId: group.id },
                select: {
                    id: true,
                    displayName: true,
                    removedAt: true,
                    userId: true,
                    claimTokenHash: true,
                    paymentMethod: true,
                    paymentHandle: true,
                },
                orderBy: { createdAt: 'asc' },
            }),
            this.groups.getActivity(group.id, opts.before, exports.GUEST_PAGE_ACTIVITY, { guestView: true }),
            actor && group.status === 'active' ? this.items.listOpenForGuest(group.id, actor.id) : Promise.resolve([]),
        ]);
        const names = new Map(allMembers.map((m) => [m.id, m.displayName]));
        const byId = new Map(allMembers.map((m) => [m.id, m]));
        const nameOf = (id) => names.get(id) ?? '?';
        const balanceOf = new Map(state.ledger.balances.map((b) => [b.memberId, b.netAmount]));
        const members = state.members.map((m) => ({
            id: m.id,
            name: m.displayName,
            balance: balanceOf.get(m.id) ?? 0,
        }));
        const claimable = allMembers
            .filter((m) => !m.removedAt && !m.userId && !m.claimTokenHash)
            .map((m) => ({ id: m.id, name: m.displayName }));
        const transfers = state.ledger.suggestedTransfers.map((t) => {
            const iAmPayer = !!actor && t.fromMemberId === actor.id;
            const iAmReceiver = !!actor && t.toMemberId === actor.id;
            let pay = null;
            if (iAmPayer) {
                const creditor = byId.get(t.toMemberId);
                if (creditor?.paymentMethod && creditor?.paymentHandle) {
                    const built = (0, guest_page_1.buildGuestPayLink)(creditor.paymentMethod, creditor.paymentHandle, t.amount, group.currencyCode);
                    if (built.paymentLink || built.instructions) {
                        pay = {
                            link: built.paymentLink,
                            method: creditor.paymentMethod,
                            handle: creditor.paymentHandle,
                            textOnly: !built.paymentLink,
                        };
                    }
                }
            }
            return {
                fromId: t.fromMemberId,
                toId: t.toMemberId,
                fromName: nameOf(t.fromMemberId),
                toName: nameOf(t.toMemberId),
                amount: t.amount,
                maxAmount: (0, group_ledger_1.maxSettlementAmount)(t.fromMemberId, t.toMemberId, state.ledger.balances) ?? t.amount,
                canSettle: iAmPayer || iAmReceiver,
                iAmReceiver,
                pay,
            };
        });
        const items = activity.items.flatMap((it) => {
            if (it.kind === 'event') {
                if (it.event.kind !== 'member_merged')
                    return [];
                return [
                    {
                        kind: 'event',
                        id: it.event.id,
                        subjectName: it.event.subjectName,
                        targetName: it.event.targetName ?? nameOf(it.event.targetMemberId ?? ''),
                    },
                ];
            }
            if (it.kind === 'expense') {
                const e = it.expense;
                return [{
                        kind: 'expense',
                        id: e.id,
                        description: e.description,
                        amount: e.amount,
                        original: e.originalCurrency && e.originalAmount !== null && e.originalCurrency !== group.currencyCode
                            ? { amount: e.originalAmount, currencyCode: e.originalCurrency, manualRate: e.fxRateSource === 'manual' }
                            : null,
                        date: e.date,
                        paidByName: nameOf(e.paidByMemberId),
                        addedByName: e.createdByMemberId && e.createdByMemberId !== e.paidByMemberId ? nameOf(e.createdByMemberId) : null,
                        deleted: !!e.deletedAt,
                        canDelete: !!actor && e.createdByMemberId === actor.id,
                    }];
            }
            const s = it.settlement;
            return [{
                    kind: 'settlement',
                    id: s.id,
                    fromName: nameOf(s.fromMemberId),
                    toName: nameOf(s.toMemberId),
                    amount: s.amount,
                    voided: !!s.voidedAt,
                    canVoid: !!actor && (s.recordedByMemberId === actor.id || s.toMemberId === actor.id),
                }];
        });
        const receipts = openReceipts.map((r) => ({
            id: r.id,
            description: r.description,
            amount: r.amount,
            itemCurrency: r.itemCurrency,
            payerName: nameOf(r.paidByMemberId),
            openUntil: r.claimsOpenUntil.slice(0, 10),
            myTotal: r.myTotal,
            lines: r.lines,
        }));
        const meRow = actor ? byId.get(actor.id) : null;
        return {
            token: group.guestToken,
            lang: opts.lang,
            groupName: group.name,
            emoji: group.emoji,
            currencyCode: group.currencyCode,
            entryCurrencies: (0, group_fx_1.entryCurrencyOptions)(group.currencyCode),
            archived: group.status === 'archived',
            me: actor
                ? {
                    id: actor.id,
                    name: actor.name,
                    csrf: (0, exports.csrfFor)(actor.secret),
                    paymentMethod: meRow?.paymentMethod ?? null,
                    paymentHandle: meRow?.paymentHandle ?? null,
                    restoreCode: opts.restoreCode,
                }
                : null,
            claimable,
            members,
            transfers,
            ledgerVersion: group.ledgerVersion,
            activity: items,
            nextBefore: activity.nextBefore,
            receipts,
            claimsOpen: group.status === 'active' && state.hasOpenItemClaims === true,
            rid: (0, crypto_1.randomBytes)(8).toString('hex'),
            flash: opts.flash,
            showAndroidAppButton: opts.showAndroidAppButton,
            today: new Date().toISOString().slice(0, 10),
        };
    }
    async join(group, body) {
        const secret = (0, crypto_1.randomBytes)(16).toString('hex');
        const hash = (0, exports.sha256Hex)(secret);
        const memberId = str(body.memberId);
        if (memberId) {
            const res = await this.prisma.expenseGroupMember.updateMany({
                where: { id: memberId, groupId: group.id, userId: null, claimTokenHash: null, removedAt: null },
                data: { claimTokenHash: hash, claimedAt: new Date(), joinedVia: 'guest' },
            });
            return res.count === 1 ? { secret } : { flash: 'taken' };
        }
        const name = cleanText(body.name, 40);
        if (!name)
            return { flash: 'invalid' };
        try {
            await this.groups.createMember(group.id, name, null, hash);
            return { secret };
        }
        catch (e) {
            return { flash: flashFor(e) || 'invalid' };
        }
    }
    async restore(group, secret) {
        return !!(await this.identify(group, secret));
    }
    async forget(group, actor) {
        await this.prisma.expenseGroupMember.updateMany({
            where: { id: actor.id, groupId: group.id },
            data: { claimTokenHash: null, claimedAt: null },
        });
    }
    async addExpense(group, actor, body) {
        const today = new Date().toISOString().slice(0, 10);
        const rid = str(body.rid);
        const description = cleanText(body.description, 120);
        const amount = parseAmount(body.amount);
        const date = parseDate(body.date, today);
        const paidBy = str(body.paidBy);
        const splitType = body.splitType === 'exact' ? 'exact' : body.splitType === 'equal' ? 'equal' : null;
        if (body.currency !== undefined && typeof body.currency !== 'string')
            return 'invalid';
        const rawCurrency = str(body.currency);
        const currency = rawCurrency === null || rawCurrency === '' ? group.currencyCode : rawCurrency;
        if (!(0, group_fx_1.isAllowedEntryCurrency)(currency, group.currencyCode))
            return 'invalid';
        if (!rid || !RID_RE.test(rid) || !description || amount === null || !date || !paidBy || !splitType)
            return 'invalid';
        const live = await this.prisma.expenseGroupMember.findMany({
            where: { groupId: group.id, removedAt: null },
            select: { id: true },
        });
        if (!live.some((m) => m.id === paidBy))
            return '';
        const shares = [];
        for (const m of live) {
            if (splitType === 'equal') {
                if (body[`inc_${m.id}`] !== undefined)
                    shares.push({ memberId: m.id });
            }
            else {
                const v = parseAmount(body[`amt_${m.id}`]);
                if (v !== null)
                    shares.push({ memberId: m.id, value: v });
            }
        }
        if (shares.length === 0 || shares.length > groups_service_1.MAX_SHARES)
            return 'invalid';
        try {
            await this.groups.createExpense(group.id, actor.id, {
                clientRequestId: rid,
                description,
                amount,
                date,
                paidByMemberId: paidBy,
                splitType,
                shares,
                currencyCode: currency,
            });
            return currency === group.currencyCode ? 'added' : 'addedfx';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async claimItems(group, actor, expenseId, body) {
        if (typeof expenseId !== 'string' || !/^[0-9a-f-]{36}$/.test(expenseId))
            return '';
        const scope = [];
        const checked = [];
        let seen = 0;
        for (const key of Object.keys(body)) {
            const m = CLAIM_KEY_RE.exec(key);
            if (!m)
                continue;
            if (++seen > MAX_CLAIM_KEYS)
                return 'invalid';
            (m[1] === 'l' ? scope : checked).push(m[2]);
        }
        if (scope.length === 0)
            return 'invalid';
        const inScope = new Set(scope);
        try {
            await this.items.setMyClaims(group.id, actor.id, expenseId, checked.filter((id) => inScope.has(id)), { scope, strict: false, skipHandSplit: true });
            return 'claimed';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async deleteExpense(group, actor, expenseId) {
        const own = await this.prisma.groupExpense.findFirst({
            where: { id: expenseId, groupId: group.id, deletedAt: null, createdByMemberId: actor.id },
            select: { id: true },
        });
        if (!own)
            return '';
        try {
            await this.groups.deleteExpense(group.id, actor.id, own.id);
            return '';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async settle(group, actor, body) {
        const rid = str(body.rid);
        const from = str(body.fromMemberId);
        const to = str(body.toMemberId);
        const amount = parseAmount(body.amount);
        const v = typeof body.v === 'string' && /^\d{1,9}$/.test(body.v) ? Number(body.v) : null;
        if (!rid || !RID_RE.test(rid) || !from || !to || amount === null || v === null)
            return 'invalid';
        try {
            await this.groups.createSettlement(group.id, actor.id, {
                clientRequestId: rid,
                fromMemberId: from,
                toMemberId: to,
                amount,
                ledgerVersion: v,
            });
            return 'settled';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async voidSettlement(group, actor, settlementId) {
        const s = await this.prisma.groupSettlement.findFirst({
            where: {
                id: settlementId,
                groupId: group.id,
                voidedAt: null,
                OR: [{ recordedByMemberId: actor.id }, { toMemberId: actor.id }],
            },
            select: { id: true },
        });
        if (!s)
            return '';
        try {
            await this.groups.voidSettlement(group.id, actor.id, s.id);
            return '';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async savePaymentInfo(group, actor, body) {
        const rawMethod = str(body.paymentMethod) ?? '';
        if (rawMethod !== '' && !dto_1.SETTLE_METHODS.includes(rawMethod))
            return 'invalid';
        const rawHandle = str(body.paymentHandle) ?? '';
        const handle = rawHandle.trim() === '' ? null : cleanText(rawHandle, 64);
        if (rawHandle.trim() !== '' && handle === null)
            return 'invalid';
        try {
            await this.groups.updateMember(group.id, actor.id, actor.id, {
                paymentMethod: (rawMethod === '' ? null : rawMethod),
                paymentHandle: rawMethod === '' ? null : handle,
            });
            return 'saved';
        }
        catch (e) {
            return flashFor(e);
        }
    }
    async mintLinkCode(group, actor) {
        const code = (0, crypto_1.randomBytes)(16).toString('hex');
        const key = `grp:link:${code}`;
        await this.cache.set(key, { groupId: group.id, memberId: actor.id, guestToken: group.guestToken, claim: (0, groups_service_1.linkClaimBinding)((0, exports.sha256Hex)(actor.secret)),
            exp: Date.now() + exports.LINK_CODE_TTL_SECONDS * 1000,
        }, exports.LINK_CODE_TTL_SECONDS);
        const stored = await this.cache.get(key);
        return stored ? code : null;
    }
};
exports.GroupGuestService = GroupGuestService;
exports.GroupGuestService = GroupGuestService = GroupGuestService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        groups_service_1.GroupsService,
        group_items_service_1.GroupItemsService])
], GroupGuestService);
function readCookie(header, name) {
    if (typeof header !== 'string' || header.length > 4096)
        return null;
    for (const part of header.split(';')) {
        const i = part.indexOf('=');
        if (i < 0)
            continue;
        if (part.slice(0, i).trim() === name)
            return part.slice(i + 1).trim();
    }
    return null;
}
function buildSetCookie(token, secret) {
    const base = `${exports.GUEST_COOKIE}=${secret ?? ''}; Path=/g/${token}; HttpOnly; Secure; SameSite=Lax`;
    return secret ? `${base}; Max-Age=${exports.GUEST_COOKIE_MAX_AGE_SECONDS}` : `${base}; Max-Age=0`;
}
//# sourceMappingURL=group-guest.service.js.map