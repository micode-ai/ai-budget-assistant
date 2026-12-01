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
exports.ShoppingListController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const shopping_list_service_1 = require("./shopping-list.service");
const shopping_list_template_service_1 = require("./shopping-list-template.service");
const dto_1 = require("./dto");
let ShoppingListController = class ShoppingListController {
    constructor(service, templates) {
        this.service = service;
        this.templates = templates;
    }
    getLists(req) {
        return this.service.getLists(req.accountId, req.user.id);
    }
    createList(req, dto) {
        return this.service.createList(req.accountId, req.user.id, dto);
    }
    getSuggestions(req) {
        return this.service.getRestockSuggestions(req.accountId);
    }
    getDeals(req) {
        return this.service.getDeals(req.accountId);
    }
    getPriceHint(req, query) {
        return this.service.getPriceHint(req.accountId, query.name);
    }
    getTemplates(req) {
        return this.templates.list(req.accountId);
    }
    createTemplate(req, dto) {
        return this.templates.create(req.accountId, req.user.id, dto);
    }
    applyTemplate(req, templateId, dto) {
        return this.templates.apply(req.accountId, req.user.id, templateId, dto.listId);
    }
    renameTemplate(req, templateId, dto) {
        return this.templates.rename(req.accountId, templateId, dto);
    }
    deleteTemplate(req, templateId) {
        return this.templates.remove(req.accountId, templateId);
    }
    updateItem(req, itemId, dto) {
        return this.service.updateItem(req.accountId, itemId, dto);
    }
    deleteItem(req, itemId) {
        return this.service.deleteItem(req.accountId, itemId);
    }
    addItem(req, id, dto) {
        return this.service.addItem(req.accountId, req.user.id, id, dto);
    }
    clearChecked(req, id) {
        return this.service.clearChecked(req.accountId, id);
    }
    createGuestLink(req, id) {
        return this.service.createGuestLink(req.accountId, id);
    }
    revokeGuestLink(req, id) {
        return this.service.revokeGuestLink(req.accountId, id);
    }
    updateList(req, id, dto) {
        return this.service.updateList(req.accountId, id, dto);
    }
    deleteList(req, id) {
        return this.service.deleteList(req.accountId, id);
    }
};
exports.ShoppingListController = ShoppingListController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "getLists", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateListDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "createList", null);
__decorate([
    (0, common_1.Get)('suggestions'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "getSuggestions", null);
__decorate([
    (0, common_1.Get)('deals'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "getDeals", null);
__decorate([
    (0, common_1.Get)('price-hint'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.PriceHintQueryDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "getPriceHint", null);
__decorate([
    (0, common_1.Get)('templates'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "getTemplates", null);
__decorate([
    (0, common_1.Post)('templates'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateTemplateDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "createTemplate", null);
__decorate([
    (0, common_1.Post)('templates/:templateId/apply'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('templateId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.ApplyTemplateDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "applyTemplate", null);
__decorate([
    (0, common_1.Patch)('templates/:templateId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('templateId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateTemplateDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "renameTemplate", null);
__decorate([
    (0, common_1.Delete)('templates/:templateId'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('templateId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "deleteTemplate", null);
__decorate([
    (0, common_1.Patch)('items/:itemId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateItemDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "updateItem", null);
__decorate([
    (0, common_1.Delete)('items/:itemId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('itemId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "deleteItem", null);
__decorate([
    (0, common_1.Post)(':id/items'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.CreateItemDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "addItem", null);
__decorate([
    (0, common_1.Post)(':id/clear-checked'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "clearChecked", null);
__decorate([
    (0, common_1.Post)(':id/guest-link'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "createGuestLink", null);
__decorate([
    (0, common_1.Delete)(':id/guest-link'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "revokeGuestLink", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateListDto]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "updateList", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(new account_role_guard_1.ViewerBlockGuard()),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShoppingListController.prototype, "deleteList", null);
exports.ShoppingListController = ShoppingListController = __decorate([
    (0, common_1.Controller)('shopping-list'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, account_context_middleware_1.AccountContextGuard),
    __metadata("design:paramtypes", [shopping_list_service_1.ShoppingListService,
        shopping_list_template_service_1.ShoppingListTemplateService])
], ShoppingListController);
//# sourceMappingURL=shopping-list.controller.js.map