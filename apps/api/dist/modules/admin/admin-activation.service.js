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
exports.AdminActivationService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const admin_emails_util_1 = require("./admin-emails.util");
const admin_activation_util_1 = require("./admin-activation.util");
let AdminActivationService = class AdminActivationService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
    }
    async getReport(params) {
        const key = `admin:activation:${params.weeks}:${params.includeInternal ? 1 : 0}`;
        const cached = await this.cache.get(key);
        if (cached)
            return cached;
        const now = new Date();
        const internalEmails = params.includeInternal ? [] : (0, admin_emails_util_1.parseAdminEmails)();
        const [users, dayRows, firstRows] = await Promise.all([
            this.prisma.user.findMany({ select: { id: true, email: true, createdAt: true, lastSyncAt: true } }),
            this.prisma.$queryRaw `
        SELECT user_id, to_char(date(created_at), 'YYYY-MM-DD') AS day FROM expenses WHERE is_deleted = false
        UNION
        SELECT user_id, to_char(date(created_at), 'YYYY-MM-DD') AS day FROM incomes WHERE is_deleted = false`,
            this.prisma.$queryRaw `
        SELECT DISTINCT ON (user_id) user_id, created_at, source FROM (
          SELECT user_id, created_at, source FROM expenses WHERE is_deleted = false
          UNION ALL
          SELECT user_id, created_at, source FROM incomes WHERE is_deleted = false
        ) t
        ORDER BY user_id, created_at ASC`,
        ]);
        const internal = new Set(internalEmails);
        let excludedAccounts = 0;
        const signups = [];
        for (const u of users) {
            if (internal.size > 0 && internal.has(u.email.toLowerCase())) {
                excludedAccounts++;
                continue;
            }
            if (!(0, admin_activation_util_1.inReportWindow)(u.createdAt, params.weeks, now))
                continue;
            signups.push({ userId: u.id, createdAt: u.createdAt, lastSyncAt: u.lastSyncAt });
        }
        const activeDays = new Map();
        for (const r of dayRows) {
            let set = activeDays.get(r.user_id);
            if (!set)
                activeDays.set(r.user_id, (set = new Set()));
            set.add(r.day);
        }
        const firstTx = new Map(firstRows.map((r) => [r.user_id, { at: new Date(r.created_at), source: r.source || 'manual' }]));
        const report = (0, admin_activation_util_1.computeActivationReport)(signups, activeDays, firstTx, now);
        const response = {
            generatedAt: now.toISOString(),
            weeks: params.weeks,
            internalExcluded: !params.includeInternal,
            excludedAccounts,
            ...report,
        };
        await this.cache.set(key, response, 600);
        return response;
    }
};
exports.AdminActivationService = AdminActivationService;
exports.AdminActivationService = AdminActivationService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], AdminActivationService);
//# sourceMappingURL=admin-activation.service.js.map