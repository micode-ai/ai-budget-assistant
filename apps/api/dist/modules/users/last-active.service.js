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
exports.LastActiveService = exports.LAST_ACTIVE_THROTTLE_SEC = exports.lastActiveKey = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const lastActiveKey = (userId) => `lastactive:${userId}`;
exports.lastActiveKey = lastActiveKey;
exports.LAST_ACTIVE_THROTTLE_SEC = 900;
let LastActiveService = class LastActiveService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
    }
    async touch(userId, client) {
        const isFirstInWindow = await this.cache.setIfAbsent((0, exports.lastActiveKey)(userId), exports.LAST_ACTIVE_THROTTLE_SEC);
        if (!isFirstInWindow)
            return;
        await this.prisma.user
            .update({ where: { id: userId }, data: { lastSyncAt: new Date(), ...(client ?? {}) } })
            .catch(() => null);
    }
};
exports.LastActiveService = LastActiveService;
exports.LastActiveService = LastActiveService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], LastActiveService);
//# sourceMappingURL=last-active.service.js.map