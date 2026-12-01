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
exports.ShoppingListGuestController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const prisma_service_1 = require("../../database/prisma.service");
const guest_list_page_1 = require("./helpers/guest-list-page");
const guest_list_page_i18n_1 = require("./helpers/guest-list-page-i18n");
let ShoppingListGuestController = class ShoppingListGuestController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findUsableList(token) {
        return this.prisma.shoppingList.findFirst({
            where: { guestToken: token, isDeleted: false, isArchived: false },
            select: {
                id: true,
                name: true,
                account: { select: { currencyCode: true } },
                items: {
                    where: { isDeleted: false },
                    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
                    select: { id: true, rawLabel: true, quantity: true, unitPrice: true, isChecked: true },
                },
            },
        });
    }
    buildModel(list, token) {
        return {
            listName: list.name,
            currencyCode: list.account.currencyCode,
            items: list.items.map((item) => ({
                id: item.id,
                rawLabel: item.rawLabel,
                quantity: Number(item.quantity),
                unitPrice: item.unitPrice == null ? null : Number(item.unitPrice),
                isChecked: item.isChecked,
            })),
            toggleActionBase: `/sl/${token}/items`,
        };
    }
    async guestPage(token, req) {
        const strings = (0, guest_list_page_i18n_1.getGuestListPageStrings)((0, guest_list_page_i18n_1.resolveGuestListLang)(req));
        const list = await this.findUsableList(token);
        if (!list)
            return (0, guest_list_page_1.renderListNotFoundPage)(strings);
        return (0, guest_list_page_1.renderGuestListPage)(this.buildModel(list, token), strings);
    }
    async toggleItem(token, itemId, req, res) {
        const strings = (0, guest_list_page_i18n_1.getGuestListPageStrings)((0, guest_list_page_i18n_1.resolveGuestListLang)(req));
        const list = await this.findUsableList(token);
        if (!list) {
            res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            res.send((0, guest_list_page_1.renderListNotFoundPage)(strings));
            return;
        }
        const item = list.items.find((i) => i.id === itemId);
        if (item) {
            await this.prisma.shoppingListItem.update({
                where: { id: item.id },
                data: { isChecked: !item.isChecked, syncVersion: { increment: 1 } },
            });
        }
        res.set('Cache-Control', 'no-store');
        res.redirect(303, `/sl/${encodeURIComponent(token)}`);
    }
};
exports.ShoppingListGuestController = ShoppingListGuestController;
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
], ShoppingListGuestController.prototype, "guestPage", null);
__decorate([
    (0, common_1.Post)(':token/items/:itemId/toggle'),
    (0, common_1.UseGuards)(throttler_1.ThrottlerGuard),
    (0, throttler_1.Throttle)({ default: { limit: 30, ttl: 60000 } }),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], ShoppingListGuestController.prototype, "toggleItem", null);
exports.ShoppingListGuestController = ShoppingListGuestController = __decorate([
    (0, common_1.Controller)('sl'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ShoppingListGuestController);
//# sourceMappingURL=shopping-list-guest.controller.js.map