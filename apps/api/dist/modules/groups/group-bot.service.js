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
var GroupBotService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupBotService = exports.BOT_GROUP_RATE_WINDOW_MS = exports.BOT_GROUP_RATE_LIMIT = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const fx_1 = require("../../common/utils/fx");
const groups_service_1 = require("./groups.service");
const group_bot_1 = require("./group-bot");
exports.BOT_GROUP_RATE_LIMIT = 20;
exports.BOT_GROUP_RATE_WINDOW_MS = 60_000;
const errCode = (e) => {
    const r = e?.getResponse?.();
    return r && typeof r === 'object' ? r.code : undefined;
};
let GroupBotService = GroupBotService_1 = class GroupBotService {
    constructor(prisma, cache, groups) {
        this.prisma = prisma;
        this.cache = cache;
        this.groups = groups;
        this.logger = new common_1.Logger(GroupBotService_1.name);
    }
    key(p, draftId) {
        return `${p.keyPrefix}:${draftId}`;
    }
    async listActiveGroups(userId) {
        const rows = await this.prisma.expenseGroupMember.findMany({
            where: { userId, removedAt: null, group: { status: 'active' } },
            select: { group: { select: { id: true, name: true, emoji: true, currencyCode: true } } },
            orderBy: { group: { updatedAt: 'desc' } },
            take: group_bot_1.BOT_GROUP_PICKER_MAX,
        });
        return rows.map((r) => r.group);
    }
    async resolveMembership(userId, groupId) {
        return this.prisma.expenseGroupMember.findFirst({
            where: { groupId, userId, removedAt: null, group: { status: 'active' } },
            select: { id: true, group: { select: { id: true, name: true, emoji: true, currencyCode: true } } },
        });
    }
    groupLabel(g) {
        return g.emoji ? `${g.emoji} ${g.name}` : g.name;
    }
    async loadDraft(p, caller, draftId) {
        if (!/^[a-f0-9]{16}$/.test(draftId))
            return null;
        const draft = await this.cache.get(this.key(p, draftId));
        if (!draft || draft.userId !== caller.userId)
            return null;
        return draft;
    }
    async withinRateLimit(p, userId) {
        try {
            const hits = await this.cache.incrementWindow(`grp:rl:${p.keyPrefix}:${userId}`, exports.BOT_GROUP_RATE_WINDOW_MS);
            return hits <= exports.BOT_GROUP_RATE_LIMIT;
        }
        catch (e) {
            this.logger.warn(`Group command rate limit unavailable, refusing: ${e}`);
            return false;
        }
    }
    async replaceActiveDraft(p, userId, draftId) {
        const pointer = `${p.keyPrefix}:active:${userId}`;
        const previous = await this.cache.get(pointer);
        if (previous && /^[a-f0-9]{16}$/.test(previous))
            await this.cache.del(this.key(p, previous));
        await this.cache.set(pointer, draftId, group_bot_1.BOT_GROUP_DRAFT_TTL_SEC);
    }
    async start(p, caller, args, messageKey) {
        const lang = caller.language;
        if (!(await this.withinRateLimit(p, caller.userId)))
            return { kind: 'text', text: p.t('groupRateLimited', lang) };
        const parsed = args.trim() ? (0, group_bot_1.parseGroupCommand)(args) : null;
        if (!parsed)
            return { kind: 'text', text: p.t('groupUsage', lang, { command: p.command }) };
        const groups = await this.listActiveGroups(caller.userId);
        if (groups.length === 0)
            return { kind: 'text', text: p.t('groupNone', lang) };
        const draftId = (0, crypto_1.randomBytes)(8).toString('hex');
        const draft = {
            userId: caller.userId,
            amount: parsed.amount,
            currencyCode: parsed.currencyCode,
            description: parsed.description,
            messageKey,
            candidates: groups.map((g) => g.id),
            groupId: groups.length === 1 ? groups[0].id : null,
        };
        await this.replaceActiveDraft(p, caller.userId, draftId);
        if (draft.groupId)
            return this.card(p, caller, draftId, draft);
        await this.cache.set(this.key(p, draftId), draft, group_bot_1.BOT_GROUP_DRAFT_TTL_SEC);
        return {
            kind: 'picker',
            text: p.t('groupPick', lang),
            buttonLabel: p.t('groupPickButton', lang),
            draftId,
            options: groups.map((g, index) => ({ index, label: this.groupLabel(g) })),
        };
    }
    async pick(p, caller, draftId, rawIndex) {
        const lang = caller.language;
        const draft = await this.loadDraft(p, caller, draftId);
        if (!draft)
            return { kind: 'text', text: p.t('groupExpired', lang) };
        const index = /^\d{1,2}$/.test(rawIndex) ? Number(rawIndex) : -1;
        const groupId = draft.candidates[index];
        if (!groupId)
            return { kind: 'text', text: p.t('groupExpired', lang) };
        draft.groupId = groupId;
        return this.card(p, caller, draftId, draft);
    }
    async card(p, caller, draftId, draft) {
        const lang = caller.language;
        const membership = await this.resolveMembership(caller.userId, draft.groupId);
        if (!membership) {
            await this.cache.del(this.key(p, draftId));
            return { kind: 'text', text: p.t('groupNotAvailable', lang) };
        }
        const group = membership.group;
        const memberCount = await this.prisma.expenseGroupMember.count({ where: { groupId: group.id, removedAt: null } });
        if (memberCount > groups_service_1.MAX_SHARES) {
            await this.cache.del(this.key(p, draftId));
            return { kind: 'text', text: p.t('groupOpenInApp', lang) };
        }
        const entryCurrency = draft.currencyCode ?? group.currencyCode;
        let amountText = (0, group_bot_1.formatBotMoney)(draft.amount, entryCurrency);
        if (entryCurrency !== group.currencyCode) {
            let rate;
            try {
                rate = (await this.groups.fxPreview(group.id, entryCurrency)).rate;
            }
            catch (e) {
                if (errCode(e) !== 'CURRENCY_UNSUPPORTED')
                    throw e;
                await this.cache.del(this.key(p, draftId));
                return { kind: 'text', text: p.t('groupCurrencyUnsupported', lang, { currency: entryCurrency }) };
            }
            if (rate === null) {
                await this.cache.del(this.key(p, draftId));
                return { kind: 'text', text: p.t('groupFxUnavailable', lang, { currency: entryCurrency }) };
            }
            amountText = `${amountText} ≈ ${(0, group_bot_1.formatBotMoney)((0, fx_1.applyUnitRate)(draft.amount, rate), group.currencyCode)}`;
        }
        await this.cache.set(this.key(p, draftId), draft, group_bot_1.BOT_GROUP_DRAFT_TTL_SEC);
        const description = draft.description || p.t('groupExpenseDefault', lang);
        return {
            kind: 'confirm',
            draftId,
            text: p.t('groupConfirmCard', lang, {
                group: p.escape(this.groupLabel(group)),
                amount: amountText,
                description: p.escape(description),
                count: String(memberCount),
            }),
            confirmLabel: p.t('confirm', lang),
            cancelLabel: p.t('cancel', lang),
        };
    }
    async confirm(p, caller, draftId) {
        const lang = caller.language;
        const draft = await this.loadDraft(p, caller, draftId);
        if (!draft || !draft.groupId)
            return { kind: 'text', text: p.t('groupExpired', lang) };
        const membership = await this.resolveMembership(caller.userId, draft.groupId);
        if (!membership) {
            await this.cache.del(this.key(p, draftId));
            return { kind: 'text', text: p.t('groupNotAvailable', lang) };
        }
        const group = membership.group;
        const members = await this.prisma.expenseGroupMember.findMany({
            where: { groupId: group.id, removedAt: null },
            select: { id: true },
            orderBy: { createdAt: 'asc' },
        });
        if (members.length > groups_service_1.MAX_SHARES) {
            await this.cache.del(this.key(p, draftId));
            return { kind: 'text', text: p.t('groupOpenInApp', lang) };
        }
        const entryCurrency = draft.currencyCode ?? group.currencyCode;
        const clientRequestId = (0, group_bot_1.botClientRequestId)(p.keyPrefix, draft.messageKey, caller.userId, group.id);
        const prior = await this.prisma.groupExpense.findFirst({
            where: { groupId: group.id, clientRequestId },
            select: { createdByMemberId: true },
        });
        if (prior && prior.createdByMemberId !== membership.id) {
            await this.cache.del(this.key(p, draftId));
            return { kind: 'text', text: p.t('groupNotAvailable', lang) };
        }
        const dto = {
            clientRequestId,
            description: (0, group_bot_1.truncateCodePoints)(draft.description || p.t('groupExpenseDefault', lang), 120),
            amount: draft.amount,
            currencyCode: entryCurrency,
            date: new Date().toISOString().slice(0, 10),
            paidByMemberId: membership.id,
            splitType: 'equal',
            shares: members.map((m) => ({ memberId: m.id })),
        };
        try {
            await this.groups.createExpense(group.id, membership.id, dto);
        }
        catch (e) {
            const code = errCode(e);
            if (code === 'FX_RATE_UNAVAILABLE') {
                return { kind: 'text', text: p.t('groupFxUnavailable', lang, { currency: entryCurrency }) };
            }
            if (code === 'CURRENCY_UNSUPPORTED') {
                await this.cache.del(this.key(p, draftId));
                return { kind: 'text', text: p.t('groupCurrencyUnsupported', lang, { currency: entryCurrency }) };
            }
            if (e instanceof common_1.NotFoundException || code === 'GROUP_ARCHIVED' || e instanceof common_1.ForbiddenException) {
                await this.cache.del(this.key(p, draftId));
                return { kind: 'text', text: p.t('groupNotAvailable', lang) };
            }
            if (e instanceof common_1.BadRequestException) {
                await this.cache.del(this.key(p, draftId));
                return { kind: 'text', text: p.t('groupOpenInApp', lang) };
            }
            throw e;
        }
        await this.cache.del(this.key(p, draftId));
        const stored = await this.prisma.groupExpense.findFirst({
            where: { groupId: group.id, clientRequestId },
            select: { amount: true },
        });
        let amountText = (0, group_bot_1.formatBotMoney)(draft.amount, entryCurrency);
        if (entryCurrency !== group.currencyCode && stored) {
            amountText = `${amountText} → ${(0, group_bot_1.formatBotMoney)(Number(stored.amount), group.currencyCode)}`;
        }
        return { kind: 'text', text: p.t('groupAdded', lang, { group: p.escape(this.groupLabel(group)), amount: amountText }) };
    }
    async cancel(p, caller, draftId) {
        const draft = await this.loadDraft(p, caller, draftId);
        if (!draft)
            return { kind: 'text', text: p.t('groupExpired', caller.language) };
        await this.cache.del(this.key(p, draftId));
        return { kind: 'text', text: p.t('groupCancelled', caller.language) };
    }
};
exports.GroupBotService = GroupBotService;
exports.GroupBotService = GroupBotService = GroupBotService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        groups_service_1.GroupsService])
], GroupBotService);
//# sourceMappingURL=group-bot.service.js.map