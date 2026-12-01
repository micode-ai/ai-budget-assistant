"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.makeGroupBotWorld = makeGroupBotWorld;
exports.draftIdOf = draftIdOf;
const common_1 = require("@nestjs/common");
const group_bot_service_1 = require("../group-bot.service");
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
function makeGroupBotWorld() {
    const groups = [];
    const members = [];
    const expenses = [];
    const cacheStore = new Map();
    const rates = { EUR: 4.3 };
    let seq = 0;
    const addGroup = (g, memberUserIds) => {
        seq += 1;
        const group = {
            id: uuid(1000 + seq),
            emoji: null,
            currencyCode: 'PLN',
            status: 'active',
            updatedAt: new Date(2026, 9, seq),
            ...g,
        };
        groups.push(group);
        memberUserIds.forEach((userId, i) => {
            members.push({ id: uuid(2000 + seq * 50 + i), groupId: group.id, userId, removedAt: null, createdAt: new Date(2026, 0, i + 1) });
        });
        return group;
    };
    const liveOf = (groupId) => members.filter((m) => m.groupId === groupId && m.removedAt === null);
    const groupOf = (id) => groups.find((g) => g.id === id);
    const pickGroup = (g) => ({ id: g.id, name: g.name, emoji: g.emoji, currencyCode: g.currencyCode });
    const activeOnly = (where, g) => !where.group?.status || g.status === where.group.status;
    const prisma = {
        expenseGroupMember: {
            findMany: async ({ where, take }) => {
                if (where.userId) {
                    return members
                        .filter((m) => m.userId === where.userId && m.removedAt === null && activeOnly(where, groupOf(m.groupId)))
                        .map((m) => groupOf(m.groupId))
                        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
                        .slice(0, take ?? 1000)
                        .map((g) => ({ group: pickGroup(g) }));
                }
                return liveOf(where.groupId)
                    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
                    .map((m) => ({ id: m.id }));
            },
            findFirst: async ({ where }) => {
                const m = members.find((x) => x.groupId === where.groupId && x.userId === where.userId && x.removedAt === null && activeOnly(where, groupOf(x.groupId)));
                return m ? { id: m.id, group: pickGroup(groupOf(m.groupId)) } : null;
            },
            count: async ({ where }) => liveOf(where.groupId).length,
        },
        groupExpense: {
            findFirst: async ({ where }) => {
                const e = expenses.find((x) => x.groupId === where.groupId && x.dto.clientRequestId === where.clientRequestId);
                return e ? { amount: e.amount, createdByMemberId: e.memberId } : null;
            },
        },
    };
    const counters = new Map();
    const cache = {
        incrementWindow: async (key) => {
            counters.set(key, (counters.get(key) ?? 0) + 1);
            return counters.get(key);
        },
        get: async (key) => (cacheStore.has(key) ? JSON.parse(JSON.stringify(cacheStore.get(key))) : null),
        set: async (key, value) => {
            cacheStore.set(key, JSON.parse(JSON.stringify(value)));
        },
        del: async (...keys) => {
            for (const k of keys)
                cacheStore.delete(k);
        },
    };
    const fxCode = (code, message) => new common_1.BadRequestException({ code, message });
    const supported = ['USD', 'EUR', 'PLN', 'GBP', 'UAH', 'RUB', 'BYN'];
    const groupsService = {
        fxPreview: async (groupId, currency) => {
            const g = groupOf(groupId);
            if (currency !== g.currencyCode && !supported.includes(currency))
                throw fxCode('CURRENCY_UNSUPPORTED', 'unsupported');
            return { groupCurrency: g.currencyCode, currencyCode: currency, rate: currency === g.currencyCode ? 1 : rates[currency] ?? null };
        },
        createExpense: async (groupId, memberId, dto) => {
            if (!members.some((m) => m.id === memberId && m.groupId === groupId && m.removedAt === null)) {
                throw new common_1.NotFoundException('Group not found');
            }
            if (expenses.some((e) => e.groupId === groupId && e.dto.clientRequestId === dto.clientRequestId))
                return {};
            const g = groupOf(groupId);
            let amount = dto.amount;
            if (dto.currencyCode !== g.currencyCode) {
                if (!supported.includes(dto.currencyCode))
                    throw fxCode('CURRENCY_UNSUPPORTED', 'unsupported');
                const rate = rates[dto.currencyCode];
                if (rate === undefined)
                    throw fxCode('FX_RATE_UNAVAILABLE', 'no rate');
                amount = Math.round(dto.amount * rate * 100) / 100;
            }
            expenses.push({ groupId, memberId, dto, amount });
            return {};
        },
    };
    const service = new group_bot_service_1.GroupBotService(prisma, cache, groupsService);
    const draftKeys = () => [...cacheStore.keys()].filter((k) => !k.includes(':active:'));
    return { service, counters, draftKeys, groups, members, expenses, cacheStore, rates, addGroup, groupsService };
}
function draftIdOf(callbackId) {
    const m = /([a-f0-9]{16})/.exec(callbackId);
    if (!m)
        throw new Error(`no draft id in ${callbackId}`);
    return m[1];
}
//# sourceMappingURL=group-bot.fixture.js.map