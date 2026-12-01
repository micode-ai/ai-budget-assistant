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
exports.GuestController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const receipt_split_guest_service_1 = require("./receipt-split-guest.service");
const guest_page_1 = require("./helpers/guest-page");
const guest_page_i18n_1 = require("./helpers/guest-page-i18n");
const split_calculator_1 = require("./split-calculator");
const dto_1 = require("./dto");
function statusFor(p) {
    if (p.settledAt)
        return 'settled';
    if (p.claimedAt)
        return 'claimed';
    if (p.openedAt)
        return 'opened';
    return 'sent';
}
let GuestController = class GuestController {
    constructor(guestService) {
        this.guestService = guestService;
    }
    buildModel(participant, data, token) {
        const { payer, claimantsByItem, hasReceipt, flaggedKeys } = data;
        const expense = participant.expense;
        const amount = Number(participant.amount);
        const itemIds = Array.isArray(participant.itemIds) ? participant.itemIds : null;
        const rawShares = participant.itemShareBp;
        const shareBpByItem = rawShares && typeof rawShares === 'object' && !Array.isArray(rawShares)
            ? Object.fromEntries(Object.entries(rawShares).filter((entry) => typeof entry[1] === 'number' && Number.isFinite(entry[1])))
            : {};
        const claimed = itemIds
            ? expense.items
                .filter((item) => itemIds.includes(item.id))
                .map((item) => ({
                id: item.id,
                totalPrice: Number(item.totalPrice),
                claimantCount: claimantsByItem.get(item.id) ?? 1,
                shareBp: shareBpByItem[item.id],
                description: item.description ?? '',
            }))
            : null;
        const items = claimed
            ? (0, split_calculator_1.allocateItemShares)(claimed, amount).map((share, index) => ({
                id: claimed[index].id,
                description: claimed[index].description,
                amount: share.amount,
                sharedWith: share.sharedWith,
                shareBp: share.shareBp,
                flagged: flaggedKeys.has(claimed[index].id),
            }))
            : null;
        const paymentMethods = payer.methods.map((m) => {
            const { paymentLink, instructions } = (0, guest_page_1.buildGuestPayLink)(m.method, m.handle, amount, participant.currencyCode);
            return { method: m.method, paymentLink, instructions, handle: m.handle };
        });
        return {
            guestName: participant.name,
            merchant: expense.merchant,
            dateLabel: expense.date.toISOString().slice(0, 10),
            payerName: payer.name,
            amount,
            currencyCode: participant.currencyCode,
            items,
            status: statusFor(participant),
            paymentMethods,
            postPaidAction: `/s/${token}/paid`,
            receiptUrl: hasReceipt ? `/s/${token}/receipt` : null,
            flagAction: `/s/${token}/flag`,
            wholeShareFlagged: flaggedKeys.has(null),
        };
    }
    async guestPage(token, req) {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const participant = await this.guestService.findUsableParticipant(token);
        if (!participant) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        await this.guestService.markOpened(participant);
        const data = await this.guestService.loadPageData(participant);
        return (0, guest_page_1.renderGuestPage)(this.buildModel(participant, data, token), strings);
    }
    async groupPicker(groupToken, req) {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const anchor = await this.guestService.findUsableGroupAnchor(groupToken);
        if (!anchor) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        const { merchant, siblings } = await this.guestService.getGroupPicker(anchor);
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        const entries = siblings.map((s) => ({
            name: s.name,
            href: `/s/g/${groupToken}/${s.seq}?lang=${lang}`,
        }));
        return (0, guest_page_1.renderGroupPickerPage)({ merchant, entries }, strings);
    }
    async groupConfirm(groupToken, seqParam, req) {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const anchor = await this.guestService.findUsableGroupAnchor(groupToken);
        const seq = Number(seqParam);
        if (!anchor || !Number.isInteger(seq)) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        const sibling = await this.guestService.findGroupSibling(anchor, seq);
        if (!sibling) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        const lang = (0, guest_page_i18n_1.resolveGuestLang)(req);
        return (0, guest_page_1.renderGroupConfirmPage)({
            name: sibling.name,
            yesHref: `/s/${sibling.token}?lang=${lang}`,
            noHref: `/s/g/${groupToken}?lang=${lang}`,
        }, strings);
    }
    async guestReceipt(token) {
        const file = await this.guestService.findReceiptFile(token);
        if (!file) {
            throw new common_1.NotFoundException();
        }
        return new common_1.StreamableFile(file.buffer, { type: file.contentType, disposition: 'inline' });
    }
    async markPaid(token, req) {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const participant = await this.guestService.findUsableParticipant(token);
        if (!participant) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        const claimedAt = await this.guestService.claimPaid(participant);
        const data = await this.guestService.loadPageData(participant);
        const model = this.buildModel({ ...participant, claimedAt: claimedAt ?? participant.claimedAt }, data, token);
        return (0, guest_page_1.renderGuestPage)(model, strings);
    }
    async flagItem(token, dto, req) {
        const strings = (0, guest_page_i18n_1.getGuestPageStrings)((0, guest_page_i18n_1.resolveGuestLang)(req));
        const participant = await this.guestService.findUsableParticipant(token);
        if (!participant) {
            return (0, guest_page_1.renderNotFoundPage)(strings);
        }
        await this.guestService.flagItem(participant, dto);
        const data = await this.guestService.loadPageData(participant);
        return (0, guest_page_1.renderGuestPage)(this.buildModel(participant, data, token), strings);
    }
};
exports.GuestController = GuestController;
__decorate([
    (0, common_1.Get)(':token'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "guestPage", null);
__decorate([
    (0, common_1.Get)('g/:groupToken'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Param)('groupToken')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "groupPicker", null);
__decorate([
    (0, common_1.Get)('g/:groupToken/:seq'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Param)('groupToken')),
    __param(1, (0, common_1.Param)('seq')),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "groupConfirm", null);
__decorate([
    (0, common_1.Get)(':token/receipt'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 20, ttl: 60000 } }),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    (0, common_1.Header)('X-Content-Type-Options', 'nosniff'),
    __param(0, (0, common_1.Param)('token')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "guestReceipt", null);
__decorate([
    (0, common_1.Post)(':token/paid'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "markPaid", null);
__decorate([
    (0, common_1.Post)(':token/flag'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 10, ttl: 60000 } }),
    (0, common_1.Header)('Content-Type', 'text/html; charset=utf-8'),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.FlagSplitItemDto, Object]),
    __metadata("design:returntype", Promise)
], GuestController.prototype, "flagItem", null);
exports.GuestController = GuestController = __decorate([
    (0, common_1.Controller)('s'),
    __metadata("design:paramtypes", [receipt_split_guest_service_1.ReceiptSplitGuestService])
], GuestController);
//# sourceMappingURL=guest.controller.js.map