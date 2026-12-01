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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionRevisionsService = exports.MAX_REVISIONS_PER_ENTITY = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const transaction_revision_util_1 = require("./transaction-revision.util");
exports.MAX_REVISIONS_PER_ENTITY = 20;
let TransactionRevisionsService = class TransactionRevisionsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async record(tx, p) {
        if (!p.userId || !p.after)
            return;
        if (!(0, transaction_revision_util_1.diffTransaction)(p.before, p.after))
            return;
        const members = await tx.accountMember.count({ where: { accountId: p.accountId } });
        if (members < 2)
            return;
        const account = await tx.account.findUnique({
            where: { id: p.accountId },
            select: { encryptionTier: true },
        });
        const changes = (0, transaction_revision_util_1.diffTransaction)(p.before, p.after, {
            textEncrypted: (account?.encryptionTier ?? 0) >= 1,
        });
        if (!changes)
            return;
        await tx.transactionRevision.create({
            data: {
                accountId: p.accountId,
                entityType: p.entityType,
                entityId: p.entityId,
                userId: p.userId,
                changes,
            },
        });
        const stale = await tx.transactionRevision.findMany({
            where: { entityType: p.entityType, entityId: p.entityId },
            orderBy: { createdAt: 'desc' },
            skip: exports.MAX_REVISIONS_PER_ENTITY,
            select: { id: true },
        });
        if (stale.length) {
            await tx.transactionRevision.deleteMany({ where: { id: { in: stale.map((s) => s.id) } } });
        }
    }
    async list(accountId, entityType, entityId) {
        const rows = await this.prisma.transactionRevision.findMany({
            where: { accountId, entityType, entityId },
            orderBy: { createdAt: 'desc' },
            take: exports.MAX_REVISIONS_PER_ENTITY,
            include: { user: { select: { name: true } } },
        });
        const catIds = new Set();
        for (const r of rows) {
            const c = r.changes?.categoryId;
            if (c?.from)
                catIds.add(c.from);
            if (c?.to)
                catIds.add(c.to);
        }
        const cats = catIds.size
            ? await this.prisma.category.findMany({
                where: { id: { in: [...catIds] }, accountId },
                select: { id: true, name: true },
            })
            : [];
        const names = new Map(cats.map((c) => [c.id, c.name]));
        return rows.map((r) => {
            const changes = { ...r.changes };
            if (changes.categoryId) {
                const c = changes.categoryId;
                changes.categoryId = {
                    from: c.from ? names.get(c.from) ?? null : null,
                    to: c.to ? names.get(c.to) ?? null : null,
                };
            }
            return { id: r.id, userId: r.userId, userName: r.user?.name ?? null, createdAt: r.createdAt, changes };
        });
    }
};
exports.TransactionRevisionsService = TransactionRevisionsService;
exports.TransactionRevisionsService = TransactionRevisionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TransactionRevisionsService);
//# sourceMappingURL=transaction-revisions.service.js.map