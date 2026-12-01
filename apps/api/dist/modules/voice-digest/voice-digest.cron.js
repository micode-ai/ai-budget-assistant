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
var VoiceDigestCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceDigestCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const paginate_1 = require("../../common/utils/paginate");
const digest_schedule_util_1 = require("./digest-schedule.util");
const voice_digest_service_1 = require("./voice-digest.service");
const LOCK_TTL_SEC = 8 * 24 * 60 * 60;
function errorMessage(err) {
    return err instanceof Error ? err.message : String(err);
}
let VoiceDigestCron = VoiceDigestCron_1 = class VoiceDigestCron {
    constructor(prisma, cache, service) {
        this.prisma = prisma;
        this.cache = cache;
        this.service = service;
        this.logger = new common_1.Logger(VoiceDigestCron_1.name);
    }
    async run(now = new Date()) {
        let attempted = 0;
        const pages = (0, paginate_1.paginateById)((cursor) => this.prisma.user.findMany({
            where: {
                voiceDigestEnabled: true,
                ...(cursor ? { id: { gt: cursor } } : {}),
            },
            select: {
                id: true,
                timezone: true,
                voiceDigestDay: true,
                voiceDigestHour: true,
                voiceDigestLastSentAt: true,
            },
            take: paginate_1.DEFAULT_PAGINATE_BATCH_SIZE,
            orderBy: { id: 'asc' },
        }));
        for await (const page of pages) {
            for (const user of page) {
                try {
                    const due = (0, digest_schedule_util_1.isDue)({
                        now,
                        timeZone: user.timezone,
                        day: user.voiceDigestDay,
                        hour: user.voiceDigestHour,
                        lastSentAt: user.voiceDigestLastSentAt,
                    });
                    if (!due)
                        continue;
                    const acquired = await this.cache.setIfAbsent(`vd:${user.id}:${(0, digest_schedule_util_1.isoWeekKey)(now, user.timezone)}`, LOCK_TTL_SEC);
                    if (!acquired)
                        continue;
                    attempted += 1;
                    await this.service.runForUser(user.id, { now });
                }
                catch (err) {
                    this.logger.warn(`VoiceDigestCron.run failed for user ${user.id}: ${errorMessage(err)}`);
                }
            }
        }
        return attempted;
    }
};
exports.VoiceDigestCron = VoiceDigestCron;
__decorate([
    (0, schedule_1.Cron)('5 * * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Date]),
    __metadata("design:returntype", Promise)
], VoiceDigestCron.prototype, "run", null);
exports.VoiceDigestCron = VoiceDigestCron = VoiceDigestCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        voice_digest_service_1.VoiceDigestService])
], VoiceDigestCron);
//# sourceMappingURL=voice-digest.cron.js.map