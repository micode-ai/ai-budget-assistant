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
exports.AppVersionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const semver_1 = require("./utils/semver");
const DEFAULT_STORE_URLS = {
    android: 'https://play.google.com/store/apps/details?id=com.budget.assistant',
    ios: 'https://apps.apple.com/app/id000000000',
};
let AppVersionsService = class AppVersionsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async check(platform, clientVersion) {
        const row = await this.prisma.appVersion.findFirst({
            where: { platform },
            orderBy: { publishedAt: 'desc' },
        });
        if (!row) {
            return {
                latestVersion: clientVersion,
                minSupportedVersion: clientVersion,
                isUpdateAvailable: false,
                isUpdateRequired: false,
                releaseNotes: null,
                storeUrl: DEFAULT_STORE_URLS[platform],
            };
        }
        return {
            latestVersion: row.latestVersion,
            minSupportedVersion: row.minSupportedVersion,
            isUpdateAvailable: (0, semver_1.compareSemver)(clientVersion, row.latestVersion) < 0,
            isUpdateRequired: (0, semver_1.compareSemver)(clientVersion, row.minSupportedVersion) < 0,
            releaseNotes: row.releaseNotes ?? null,
            storeUrl: row.storeUrl,
        };
    }
    async list() {
        return this.prisma.appVersion.findMany({
            orderBy: [{ platform: 'asc' }, { publishedAt: 'desc' }],
        });
    }
    async create(dto) {
        if ((0, semver_1.compareSemver)(dto.latestVersion, dto.minSupportedVersion) < 0) {
            throw new common_1.BadRequestException('latestVersion must be >= minSupportedVersion');
        }
        return this.prisma.appVersion.create({
            data: {
                platform: dto.platform,
                latestVersion: dto.latestVersion,
                minSupportedVersion: dto.minSupportedVersion,
                releaseNotes: dto.releaseNotes ?? undefined,
                storeUrl: dto.storeUrl,
                publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : undefined,
            },
        });
    }
    async update(id, dto) {
        const existing = await this.prisma.appVersion.findFirst({ where: { id } });
        if (!existing)
            throw new common_1.NotFoundException(`AppVersion ${id} not found`);
        const next = { ...existing, ...dto };
        if ((0, semver_1.compareSemver)(next.latestVersion, next.minSupportedVersion) < 0) {
            throw new common_1.BadRequestException('latestVersion must be >= minSupportedVersion');
        }
        return this.prisma.appVersion.update({
            where: { id },
            data: {
                ...dto,
                publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : undefined,
            },
        });
    }
    async remove(id) {
        const existing = await this.prisma.appVersion.findFirst({ where: { id } });
        if (!existing)
            throw new common_1.NotFoundException(`AppVersion ${id} not found`);
        await this.prisma.appVersion.delete({ where: { id } });
        return { ok: true };
    }
};
exports.AppVersionsService = AppVersionsService;
exports.AppVersionsService = AppVersionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AppVersionsService);
//# sourceMappingURL=app-versions.service.js.map