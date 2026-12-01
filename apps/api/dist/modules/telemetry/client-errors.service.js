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
var ClientErrorsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClientErrorsService = exports.CLIENT_ERROR_ALERT_TTL_SEC = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const cache_service_1 = require("../../common/cache/cache.service");
const telegram_service_1 = require("../telegram/telegram.service");
const fire_and_forget_1 = require("../../common/utils/fire-and-forget");
const client_error_util_1 = require("./client-error.util");
exports.CLIENT_ERROR_ALERT_TTL_SEC = 24 * 60 * 60;
const ALERT_MESSAGE_CHARS = 300;
const clean = (value, max) => (0, client_error_util_1.truncate)((0, client_error_util_1.redactClientText)(value ?? ''), max);
let ClientErrorsService = ClientErrorsService_1 = class ClientErrorsService {
    constructor(prisma, cache, telegram) {
        this.prisma = prisma;
        this.cache = cache;
        this.telegram = telegram;
        this.logger = new common_1.Logger(ClientErrorsService_1.name);
    }
    async report(userId, dto) {
        const message = clean(dto.message, client_error_util_1.CLIENT_ERROR_LIMITS.message);
        const stack = clean(dto.stack, client_error_util_1.CLIENT_ERROR_LIMITS.stack);
        const fingerprint = (0, client_error_util_1.clientErrorFingerprint)(message, stack);
        const row = {
            userId,
            platform: (0, client_error_util_1.truncate)(dto.platform, client_error_util_1.CLIENT_ERROR_LIMITS.platform),
            appVersion: (0, client_error_util_1.truncate)(dto.appVersion, client_error_util_1.CLIENT_ERROR_LIMITS.appVersion),
            message,
            stack,
            componentStack: clean(dto.componentStack, client_error_util_1.CLIENT_ERROR_LIMITS.componentStack),
            route: dto.route ? clean(dto.route, client_error_util_1.CLIENT_ERROR_LIMITS.route) : null,
            fatal: dto.fatal === true,
            locale: dto.locale ? (0, client_error_util_1.truncate)(dto.locale, client_error_util_1.CLIENT_ERROR_LIMITS.locale) : null,
            fingerprint,
        };
        try {
            await this.prisma.clientError.create({ data: row });
        }
        catch (err) {
            this.logger.warn(`ClientErrorsService.report store failed: ${err.message}`);
        }
        void this.alertIfNew(row).catch((0, fire_and_forget_1.logFireAndForget)(this.logger, 'ClientErrorsService.alertIfNew'));
    }
    async alertIfNew(row) {
        const isNew = await this.cache.setIfAbsent(`client-error:${row.fingerprint}`, exports.CLIENT_ERROR_ALERT_TTL_SEC);
        if (!isNew)
            return;
        const frame = (0, client_error_util_1.firstStackFrame)(row.stack);
        const lines = [
            `🐞 <b>New client error</b>${row.fatal ? ' (fatal)' : ''}`,
            '',
            `Platform: ${(0, client_error_util_1.escapeTelegramHtml)(row.platform)} ${(0, client_error_util_1.escapeTelegramHtml)(row.appVersion)}`,
            `User: <code>${(0, client_error_util_1.escapeTelegramHtml)(row.userId)}</code>`,
            `Fingerprint: <code>${row.fingerprint.slice(0, 12)}</code>`,
            '',
            `<code>${(0, client_error_util_1.escapeTelegramHtml)((0, client_error_util_1.truncate)(row.message, ALERT_MESSAGE_CHARS))}</code>`,
        ];
        if (frame)
            lines.push(`<code>${(0, client_error_util_1.escapeTelegramHtml)((0, client_error_util_1.truncate)(frame, ALERT_MESSAGE_CHARS))}</code>`);
        await this.telegram.sendMessage(lines.join('\n'));
    }
};
exports.ClientErrorsService = ClientErrorsService;
exports.ClientErrorsService = ClientErrorsService = ClientErrorsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService,
        telegram_service_1.TelegramService])
], ClientErrorsService);
//# sourceMappingURL=client-errors.service.js.map