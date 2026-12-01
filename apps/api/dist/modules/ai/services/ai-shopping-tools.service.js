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
exports.AiShoppingToolsService = void 0;
const common_1 = require("@nestjs/common");
const shopping_list_service_1 = require("../../shopping-list/shopping-list.service");
const inflation_shield_service_1 = require("../../insights/inflation-shield.service");
let AiShoppingToolsService = class AiShoppingToolsService {
    constructor(shoppingListService, inflationShieldService) {
        this.shoppingListService = shoppingListService;
        this.inflationShieldService = inflationShieldService;
    }
    async executeAddToShoppingList(data, accountId, userId) {
        const raw = Array.isArray(data.items)
            ? data.items
            : data.item != null
                ? [data.item]
                : [];
        const names = raw.map((x) => String(x));
        if (names.filter((n) => n.trim().length > 0).length === 0) {
            return { actionType: 'add_to_shopping_list', success: false, errorMessage: 'No items to add' };
        }
        const { listName, addedLabels } = await this.shoppingListService.addItemsByName(accountId, userId, names);
        return {
            actionType: 'add_to_shopping_list',
            success: true,
            data: { listName, items: addedLabels, count: addedLabels.length },
        };
    }
    async executeRemoveFromShoppingList(data, accountId) {
        const raw = Array.isArray(data.items)
            ? data.items
            : data.item != null
                ? [data.item]
                : [];
        const names = raw.map((x) => String(x));
        if (names.filter((n) => n.trim().length > 0).length === 0) {
            return { actionType: 'remove_from_shopping_list', success: false, errorMessage: 'No items to remove' };
        }
        const { removedLabels, notFoundLabels } = await this.shoppingListService.removeItemsByName(accountId, names);
        return {
            actionType: 'remove_from_shopping_list',
            success: true,
            data: { removedLabels, notFoundLabels },
        };
    }
    async executeGetShoppingSuggestions(accountId) {
        const [restock, deals] = await Promise.all([
            this.shoppingListService.getRestockSuggestions(accountId),
            this.shoppingListService.getDeals(accountId),
        ]);
        return {
            actionType: 'get_shopping_suggestions',
            success: true,
            data: {
                restock: restock.slice(0, 5),
                deals: deals.slice(0, 5),
            },
        };
    }
    async executeGetInflationShield(accountId, userId, baseCurrency) {
        const shield = await this.inflationShieldService.getShield(accountId, userId, baseCurrency || 'USD');
        return { actionType: 'get_inflation_shield', success: true, data: shield };
    }
};
exports.AiShoppingToolsService = AiShoppingToolsService;
exports.AiShoppingToolsService = AiShoppingToolsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [shopping_list_service_1.ShoppingListService,
        inflation_shield_service_1.InflationShieldService])
], AiShoppingToolsService);
//# sourceMappingURL=ai-shopping-tools.service.js.map