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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupGuestController = exports.GROUP_GUEST_CSP = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const guest_page_i18n_1 = require("../receipt-split/helpers/guest-page-i18n");
const group_guest_page_i18n_1 = require("./helpers/group-guest-page-i18n");
const group_guest_page_1 = require("./helpers/group-guest-page");
const group_guest_service_1 = require("./group-guest.service");
exports.GROUP_GUEST_CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://app.ai-budget.pl budget:; frame-ancestors 'none'; base-uri 'none'";
const WEB_LINK_BASE = 'https://app.ai-budget.pl/groups/link';
const APP_LINK_BASE = 'budget://groups/link';
const CTA_MOMENTS = ['added', 'form', 'settled'];
const bodyOf = (b) => b && typeof b === 'object' && !Array.isArray(b) ? b : {};
let GroupGuestController = class GroupGuestController {
    constructor(svc) {
        this.svc = svc;
    }
    headers(res) {
        res.set({
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex',
            'Referrer-Policy': 'same-origin',
            'Content-Security-Policy': exports.GROUP_GUEST_CSP,
            'X-Content-Type-Options': 'nosniff',
        });
    }
    html(res, status, body) {
        this.headers(res);
        res.status(status).type('text/html; charset=utf-8').send(body);
    }
    notFound(req, res) {
        this.html(res, 404, (0, group_guest_page_1.renderGroupNotFoundPage)((0, group_guest_page_i18n_1.getGroupGuestStrings)((0, guest_page_i18n_1.resolveGuestLang)(req))));
    }
    busy(req, res, status) {
        this.html(res, status, (0, group_guest_page_1.renderGroupBusyPage)((0, group_guest_page_i18n_1.getGroupGuestStrings)((0, guest_page_i18n_1.resolveGuestLang)(req))));
    }
    redirect(res, group, lang, flash, cta) {
        const q = new URLSearchParams({ lang });
        if (flash)
            q.set('f', flash);
        if (cta)
            q.set('cta', cta);
        this.headers(res);
        res.redirect(303, `/g/${group.guestToken}?${q.toString()}`);
    }
    cookieSecret(req) {
        const v = (0, group_guest_service_1.readCookie)(req.headers.cookie, group_guest_service_1.GUEST_COOKIE);
        return (0, group_guest_service_1.isValidSecret)(v) ? v : null;
    }
    isAndroid(req) {
        return /Android/i.test(String(req.headers['user-agent'] ?? ''));
    }
    async guarded(token, req, res, body, run, after) {
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        if (group.status === 'archived')
            return this.redirect(res, group, lang, 'forbidden');
        const actor = await this.svc.identify(group, this.cookieSecret(req));
        const b = bodyOf(body);
        if (!actor || !(0, group_guest_service_1.verifyCsrf)(actor.secret, b.csrf))
            return this.redirect(res, group, lang);
        const ceiling = await this.svc.checkWriteCeiling(group.id, actor.id);
        if (ceiling !== 'ok')
            return this.busy(req, res, ceiling === 'busy' ? 429 : 503);
        const flash = await run(group, actor, b);
        this.redirect(res, group, lang, flash || undefined, after?.(flash));
    }
    async page(token, f, cta, req, res) {
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        const strings = (0, group_guest_page_i18n_1.getGroupGuestStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const actor = await this.svc.identify(group, this.cookieSecret(req));
        const flash = typeof f === 'string' && group_guest_page_1.FLASH_CODES.includes(f) ? f : null;
        const moment = typeof cta === 'string' && CTA_MOMENTS.includes(cta) ? cta : null;
        const model = await this.svc.buildPage(group, actor, {
            lang: strings.lang,
            flash,
            showAndroidAppButton: this.isAndroid(req),
            restoreCode: actor && flash === 'joined' ? actor.secret : null,
        });
        this.html(res, 200, (0, group_guest_page_1.renderGroupPage)(model, strings, actor ? moment : null));
    }
    async activity(token, before, req, res) {
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        const strings = (0, group_guest_page_i18n_1.getGroupGuestStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const cursor = typeof before === 'string' && !Number.isNaN(Date.parse(before)) ? before : undefined;
        const model = await this.svc.buildPage(group, null, {
            lang: strings.lang,
            flash: null,
            showAndroidAppButton: false,
            restoreCode: null,
            before: cursor,
        });
        this.html(res, 200, (0, group_guest_page_1.renderGroupActivityPage)(model, strings));
    }
    async refuseUnsafeCookieWrite(group, req, res, lang) {
        if (!(0, group_guest_service_1.isTrustedRequestOrigin)(req.headers)) {
            this.redirect(res, group, lang, 'forbidden');
            return true;
        }
        if (await this.svc.identify(group, this.cookieSecret(req))) {
            this.redirect(res, group, lang, 'alreadyin');
            return true;
        }
        return false;
    }
    async join(token, body, req, res) {
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        if (group.status === 'archived')
            return this.redirect(res, group, lang, 'forbidden');
        if (await this.refuseUnsafeCookieWrite(group, req, res, lang))
            return;
        const ceiling = await this.svc.checkJoinCeiling(group.id);
        if (ceiling !== 'ok')
            return this.busy(req, res, ceiling === 'busy' ? 429 : 503);
        const out = await this.svc.join(group, bodyOf(body));
        if ('flash' in out)
            return this.redirect(res, group, lang, out.flash);
        res.append('Set-Cookie', (0, group_guest_service_1.buildSetCookie)(group.guestToken, out.secret));
        this.redirect(res, group, lang, 'joined');
    }
    async restore(token, body, req, res) {
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        if (await this.refuseUnsafeCookieWrite(group, req, res, lang))
            return;
        const raw = bodyOf(body).code;
        const code = typeof raw === 'string' ? raw.trim().toLowerCase() : null;
        if (!(0, group_guest_service_1.isValidSecret)(code) || !(await this.svc.restore(group, code))) {
            return this.redirect(res, group, lang, 'badcode');
        }
        res.append('Set-Cookie', (0, group_guest_service_1.buildSetCookie)(group.guestToken, code));
        this.redirect(res, group, lang);
    }
    addExpense(token, body, req, res) {
        return this.guarded(token, req, res, body, (g, a, b) => this.svc.addExpense(g, a, b), (f) => (f === 'added' || f === 'addedfx' ? 'added' : undefined));
    }
    deleteExpense(token, expenseId, body, req, res) {
        return this.guarded(token, req, res, body, (g, a) => this.svc.deleteExpense(g, a, expenseId));
    }
    claimItems(token, expenseId, body, req, res) {
        return this.guarded(token, req, res, body, (g, a, b) => this.svc.claimItems(g, a, expenseId, b));
    }
    settle(token, body, req, res) {
        return this.guarded(token, req, res, body, (g, a, b) => this.svc.settle(g, a, b), (f) => (f === 'settled' ? 'settled' : undefined));
    }
    voidSettlement(token, settlementId, body, req, res) {
        return this.guarded(token, req, res, body, (g, a) => this.svc.voidSettlement(g, a, settlementId));
    }
    paymentInfo(token, body, req, res) {
        return this.guarded(token, req, res, body, (g, a, b) => this.svc.savePaymentInfo(g, a, b));
    }
    async link(token, body, req, res) {
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        const actor = await this.svc.identify(group, this.cookieSecret(req));
        const b = bodyOf(body);
        if (!actor || !(0, group_guest_service_1.verifyCsrf)(actor.secret, b.csrf))
            return this.redirect(res, group, lang);
        const ceiling = await this.svc.checkWriteCeiling(group.id, actor.id);
        if (ceiling !== 'ok')
            return this.busy(req, res, ceiling === 'busy' ? 429 : 503);
        const code = await this.svc.mintLinkCode(group, actor);
        if (!code)
            return this.redirect(res, group, lang, 'linkfailed');
        const url = b.target === 'app' && this.isAndroid(req)
            ? `${APP_LINK_BASE}?code=${code}`
            : `${WEB_LINK_BASE}?code=${code}&src=group&loc=guest_link`;
        this.headers(res);
        res.redirect(303, url);
    }
    async forget(token, body, req, res) {
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const group = await this.svc.findGroup(token);
        if (!group)
            return this.notFound(req, res);
        const actor = await this.svc.identify(group, this.cookieSecret(req));
        if (!actor || !(0, group_guest_service_1.verifyCsrf)(actor.secret, bodyOf(body).csrf))
            return this.redirect(res, group, lang);
        await this.svc.forget(group, actor);
        res.append('Set-Cookie', (0, group_guest_service_1.buildSetCookie)(group.guestToken, null));
        this.redirect(res, group, lang);
    }
};
exports.GroupGuestController = GroupGuestController;
__decorate([
    (0, common_1.Get)(':token'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Query)('f')),
    __param(2, (0, common_1.Query)('cta')),
    __param(3, (0, common_1.Req)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "page", null);
__decorate([
    (0, common_1.Get)(':token/activity'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Query)('before')),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "activity", null);
__decorate([
    (0, common_1.Post)(':token/join'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "join", null);
__decorate([
    (0, common_1.Post)(':token/restore'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "restore", null);
__decorate([
    (0, common_1.Post)(':token/expenses'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "addExpense", null);
__decorate([
    (0, common_1.Post)(':token/expenses/:expenseId/delete'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "deleteExpense", null);
__decorate([
    (0, common_1.Post)(':token/expenses/:expenseId/claims'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Param)('expenseId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "claimItems", null);
__decorate([
    (0, common_1.Post)(':token/settle'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "settle", null);
__decorate([
    (0, common_1.Post)(':token/settlements/:settlementId/void'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Param)('settlementId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.Req)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "voidSettlement", null);
__decorate([
    (0, common_1.Post)(':token/payment-info'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], GroupGuestController.prototype, "paymentInfo", null);
__decorate([
    (0, common_1.Post)(':token/link'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 5, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "link", null);
__decorate([
    (0, common_1.Post)(':token/forget'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GroupGuestController.prototype, "forget", null);
exports.GroupGuestController = GroupGuestController = __decorate([
    (0, common_1.Controller)('g'),
    __metadata("design:paramtypes", [group_guest_service_1.GroupGuestService])
], GroupGuestController);
//# sourceMappingURL=group-guest.controller.js.map