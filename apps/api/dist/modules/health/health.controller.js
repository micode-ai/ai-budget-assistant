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
exports.HealthController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../database/prisma.service");
let HealthController = class HealthController {
    constructor(prisma, configService) {
        this.prisma = prisma;
        this.configService = configService;
        this.startedAt = Date.now();
    }
    async check() {
        let db = 'ok';
        try {
            await this.prisma.$queryRaw `SELECT 1`;
        }
        catch {
            db = 'fail';
        }
        const body = {
            status: db === 'ok' ? 'ok' : 'degraded',
            db,
            uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
            timestamp: new Date().toISOString(),
        };
        if (db === 'fail') {
            throw new common_1.HttpException(body, common_1.HttpStatus.SERVICE_UNAVAILABLE);
        }
        return body;
    }
    async checkAi() {
        const apiKey = this.configService.get('OPENAI_API_KEY');
        const timestamp = new Date().toISOString();
        if (!apiKey) {
            throw new common_1.HttpException({ status: 'fail', openai: 'unconfigured', timestamp }, common_1.HttpStatus.SERVICE_UNAVAILABLE);
        }
        const openai = new openai_1.default({ apiKey, timeout: 8000, maxRetries: 0 });
        try {
            await openai.models.list();
            return { status: 'ok', openai: 'ok', timestamp };
        }
        catch (err) {
            const e = err;
            throw new common_1.HttpException({
                status: 'fail',
                openai: 'fail',
                providerStatus: e.status ?? null,
                providerCode: e.code ?? null,
                message: (e.message ?? 'unknown').slice(0, 200),
                timestamp,
            }, common_1.HttpStatus.SERVICE_UNAVAILABLE);
        }
    }
};
exports.HealthController = HealthController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HealthController.prototype, "check", null);
__decorate([
    (0, common_1.Get)('ai'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HealthController.prototype, "checkAi", null);
exports.HealthController = HealthController = __decorate([
    (0, common_1.Controller)('health'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], HealthController);
//# sourceMappingURL=health.controller.js.map