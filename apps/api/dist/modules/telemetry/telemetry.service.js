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
exports.TelemetryService = exports.MAX_FUNNEL_ROWS = void 0;
exports.parseFormFactor = parseFormFactor;
exports.parsePlatform = parsePlatform;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const telemetry_validator_1 = require("./telemetry.validator");
const admin_emails_util_1 = require("../admin/admin-emails.util");
const KNOWN_PLATFORMS = new Set(telemetry_validator_1.TELEMETRY_PLATFORMS);
const SESSION_ID_MAX = 64;
const MAX_WINDOW_DAYS = 90;
const MAX_FUNNEL_ROWS = 200_000;
exports.MAX_FUNNEL_ROWS = MAX_FUNNEL_ROWS;
const FUNNEL_STATUS_SET = new Set(telemetry_validator_1.FUNNEL_STATUSES);
const FORM_FACTOR_SET = new Set(telemetry_validator_1.FORM_FACTORS);
function parseFormFactor(value) {
    return typeof value === 'string' && FORM_FACTOR_SET.has(value) ? value : undefined;
}
function parsePlatform(value) {
    return typeof value === 'string' && KNOWN_PLATFORMS.has(value)
        ? value
        : undefined;
}
let TelemetryService = class TelemetryService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async ingest(userId, dto) {
        const events = (0, telemetry_validator_1.sanitizeEvents)(dto.events);
        if (events.length === 0)
            return { accepted: 0 };
        const platform = KNOWN_PLATFORMS.has(dto.platform) ? dto.platform : 'unknown';
        const sessionId = String(dto.sessionId ?? '').slice(0, SESSION_ID_MAX);
        await this.prisma.telemetryEvent.createMany({
            data: events.map((event) => ({
                userId,
                name: event.name,
                screen: event.screen,
                platform,
                sessionId,
                props: event.props ?? undefined,
            })),
        });
        return { accepted: events.length };
    }
    async getFunnel(days, { includeInternal = false, maxRows = MAX_FUNNEL_ROWS, formFactor, platform } = {}) {
        const window = Math.min(Math.max(Math.trunc(days) || 30, 1), MAX_WINDOW_DAYS);
        const since = new Date(Date.now() - window * 86_400_000);
        const internalIds = includeInternal ? [] : await this.internalUserIds();
        const rows = await this.prisma.telemetryEvent.findMany({
            where: {
                createdAt: { gte: since },
                ...(platform ? { platform } : {}),
                ...(internalIds.length > 0 ? { userId: { notIn: internalIds } } : {}),
            },
            select: {
                userId: true,
                name: true,
                screen: true,
                props: true,
                sessionId: true,
                createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
            take: maxRows,
        });
        const truncated = rows.length >= maxRows;
        const sessionFactor = new Map();
        const sessionStandalone = new Map();
        const sessionUser = new Map();
        for (const row of rows) {
            sessionUser.set(row.sessionId, row.userId);
            const props = (row.props ?? {});
            if (!sessionFactor.has(row.sessionId) && typeof props.formFactor === 'string') {
                sessionFactor.set(row.sessionId, props.formFactor);
            }
            if (!sessionStandalone.has(row.sessionId) && typeof props.display === 'string') {
                sessionStandalone.set(row.sessionId, props.display === 'standalone');
            }
        }
        const factorOf = (sessionId) => sessionFactor.get(sessionId) ?? 'unknown';
        const breakdown = new Map();
        for (const [sessionId, userId] of sessionUser) {
            const key = factorOf(sessionId);
            const entry = breakdown.get(key) ?? {
                formFactor: key,
                sessions: 0,
                users: 0,
                standaloneSessions: 0,
                userIds: new Set(),
            };
            entry.sessions += 1;
            entry.userIds.add(userId);
            if (sessionStandalone.get(sessionId))
                entry.standaloneSessions += 1;
            breakdown.set(key, entry);
        }
        const formFactors = Array.from(breakdown.values())
            .map(({ userIds, ...row }) => ({ ...row, users: userIds.size }))
            .sort((a, b) => b.sessions - a.sessions);
        const flows = new Map();
        const screens = new Map();
        const screenUsers = new Map();
        const lastPerSession = new Map();
        const users = new Set();
        for (const row of rows) {
            if (formFactor && factorOf(row.sessionId) !== formFactor)
                continue;
            users.add(row.userId);
            if (row.name === 'screen_view') {
                if (!row.screen)
                    continue;
                screens.set(row.screen, (screens.get(row.screen) ?? 0) + 1);
                const seenBy = screenUsers.get(row.screen) ?? new Set();
                seenBy.add(row.userId);
                screenUsers.set(row.screen, seenBy);
                const at = row.createdAt.getTime();
                const seen = lastPerSession.get(row.sessionId);
                if (!seen || at >= seen.at)
                    lastPerSession.set(row.sessionId, { screen: row.screen, at });
                continue;
            }
            if (row.name !== 'action')
                continue;
            const props = (row.props ?? {});
            const flow = typeof props.flow === 'string' ? props.flow : null;
            const status = typeof props.status === 'string' && FUNNEL_STATUS_SET.has(props.status)
                ? props.status
                : null;
            if (!flow || !status)
                continue;
            const entry = flows.get(flow) ?? { flow, started: 0, completed: 0, abandoned: 0, failed: 0 };
            entry[status] += 1;
            flows.set(flow, entry);
        }
        const lastScreens = new Map();
        for (const { screen } of lastPerSession.values()) {
            lastScreens.set(screen, (lastScreens.get(screen) ?? 0) + 1);
        }
        const byViewsDesc = (counts) => Array.from(counts.entries())
            .map(([screen, views]) => ({ screen, views }))
            .sort((a, b) => b.views - a.views);
        const screenUsage = Array.from(screenUsers.entries())
            .map(([screen, ids]) => ({ screen, users: ids.size, views: screens.get(screen) ?? 0 }))
            .sort((a, b) => a.users - b.users || a.views - b.views || a.screen.localeCompare(b.screen));
        return {
            days: window,
            truncated,
            internalExcluded: !includeInternal,
            excludedAccounts: internalIds.length,
            users: users.size,
            formFactor: formFactor ?? null,
            platform: platform ?? null,
            formFactors,
            flows: Array.from(flows.values()),
            screens: byViewsDesc(screens),
            screenUsage,
            lastScreens: byViewsDesc(lastScreens),
        };
    }
    async internalUserIds() {
        const emails = (0, admin_emails_util_1.parseAdminEmails)();
        if (emails.length === 0)
            return [];
        const users = await this.prisma.user.findMany({
            where: { email: { in: emails, mode: 'insensitive' } },
            select: { id: true },
        });
        return users.map((u) => u.id);
    }
};
exports.TelemetryService = TelemetryService;
exports.TelemetryService = TelemetryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TelemetryService);
//# sourceMappingURL=telemetry.service.js.map