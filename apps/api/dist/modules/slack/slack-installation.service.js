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
var SlackInstallationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SlackInstallationService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../database/prisma.service");
const token_crypto_1 = require("./helpers/token-crypto");
let SlackInstallationService = SlackInstallationService_1 = class SlackInstallationService {
    constructor(prisma, config) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(SlackInstallationService_1.name);
        this.encKey = config.get('SLACK_TOKEN_ENC_KEY') || '';
    }
    async upsert(input) {
        const botToken = (0, token_crypto_1.encryptToken)(input.botTokenPlain, this.encKey);
        const data = {
            teamName: input.teamName ?? null,
            botToken,
            botUserId: input.botUserId,
            appId: input.appId ?? null,
            enterpriseId: input.enterpriseId ?? null,
            scope: input.scope ?? null,
            installedBySlackUserId: input.installedBySlackUserId ?? null,
        };
        await this.prisma.slackInstallation.upsert({
            where: { teamId: input.teamId },
            create: { teamId: input.teamId, ...data },
            update: data,
        });
        this.logger.log(`Slack installed for team ${input.teamId} (${input.teamName ?? ''})`);
    }
    async getToken(teamId) {
        const row = await this.prisma.slackInstallation.findUnique({ where: { teamId } });
        if (!row)
            return null;
        const token = (0, token_crypto_1.decryptToken)(row.botToken, this.encKey);
        if (!token) {
            this.logger.error(`Failed to decrypt bot token for team ${teamId}`);
            return null;
        }
        return token;
    }
    async getBotUserId(teamId) {
        const row = await this.prisma.slackInstallation.findUnique({
            where: { teamId },
            select: { botUserId: true },
        });
        return row?.botUserId ?? null;
    }
};
exports.SlackInstallationService = SlackInstallationService;
exports.SlackInstallationService = SlackInstallationService = SlackInstallationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], SlackInstallationService);
//# sourceMappingURL=slack-installation.service.js.map