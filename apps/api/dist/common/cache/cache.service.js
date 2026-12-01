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
var CacheService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CacheService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const ioredis_1 = require("ioredis");
let CacheService = CacheService_1 = class CacheService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(CacheService_1.name);
        const url = this.configService.get('REDIS_URL') || 'redis://localhost:6379';
        this.redis = new ioredis_1.default(url, {
            maxRetriesPerRequest: 1,
            lazyConnect: false,
            enableOfflineQueue: false,
        });
        this.redis.on('error', (err) => this.logger.warn(`redis: ${err.message}`));
    }
    async get(key) {
        try {
            const raw = await this.redis.get(key);
            return raw ? JSON.parse(raw) : null;
        }
        catch (err) {
            this.logger.warn(`cache get failed for ${key}: ${err.message}`);
            return null;
        }
    }
    async set(key, value, ttlSec) {
        try {
            await this.redis.set(key, JSON.stringify(value), 'EX', ttlSec);
        }
        catch (err) {
            this.logger.warn(`cache set failed for ${key}: ${err.message}`);
        }
    }
    async setIfAbsent(key, ttlSec) {
        try {
            const res = await this.redis.set(key, '1', 'EX', ttlSec, 'NX');
            return res === 'OK';
        }
        catch (err) {
            this.logger.warn(`cache setIfAbsent failed for ${key}: ${err.message}`);
            return false;
        }
    }
    async setIfAbsentStrict(key, ttlSec) {
        const res = await this.redis.set(key, '1', 'EX', ttlSec, 'NX');
        return res === 'OK';
    }
    async del(...keys) {
        if (keys.length === 0)
            return;
        try {
            await this.redis.del(...keys);
        }
        catch (err) {
            this.logger.warn(`cache del failed: ${err.message}`);
        }
    }
    async getAndDelete(key) {
        try {
            const raw = await this.redis.getdel(key);
            return raw ? JSON.parse(raw) : null;
        }
        catch (err) {
            this.logger.warn(`cache getAndDelete failed for ${key}: ${err.message}`);
            return null;
        }
    }
    async setStrict(key, value, ttlSec) {
        await this.redis.set(key, JSON.stringify(value), 'EX', ttlSec);
    }
    async takeOnce(key) {
        const raw = await this.redis.getdel(key);
        return raw ? JSON.parse(raw) : null;
    }
    async delByPrefix(prefix) {
        try {
            const pattern = `${prefix}*`;
            let cursor = '0';
            const toDelete = [];
            do {
                const [nextCursor, keys] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
                cursor = nextCursor;
                toDelete.push(...keys);
            } while (cursor !== '0');
            if (toDelete.length > 0)
                await this.redis.del(...toDelete);
        }
        catch (err) {
            this.logger.warn(`cache delByPrefix failed for ${prefix}: ${err.message}`);
        }
    }
    async ping() {
        return this.redis.ping();
    }
    async incrementWindow(key, windowMs) {
        const results = (await this.redis
            .pipeline()
            .incr(key)
            .pexpire(key, windowMs, 'NX')
            .exec());
        const [incrErr, totalHits] = results[0];
        if (incrErr)
            throw incrErr;
        return totalHits;
    }
    async incrementWindowWithTtl(key, windowMs) {
        const results = (await this.redis
            .pipeline()
            .incr(key)
            .pexpire(key, windowMs, 'NX')
            .pttl(key)
            .exec());
        const [incrErr, totalHits] = results[0];
        if (incrErr)
            throw incrErr;
        const [ttlErr, ttl] = results[2] ?? [null, -1];
        if (ttlErr)
            throw ttlErr;
        const ttlMs = typeof ttl === 'number' && ttl > 0 ? ttl : windowMs;
        return { hits: totalHits, ttlMs };
    }
    async peekWindow(key) {
        const raw = await this.redis.get(key);
        const n = raw === null ? 0 : parseInt(raw, 10);
        return Number.isFinite(n) ? n : 0;
    }
    async onModuleDestroy() {
        await this.redis.quit().catch(() => undefined);
    }
};
exports.CacheService = CacheService;
exports.CacheService = CacheService = CacheService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], CacheService);
//# sourceMappingURL=cache.service.js.map