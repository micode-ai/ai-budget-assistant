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
exports.CategorizeBotService = void 0;
const common_1 = require("@nestjs/common");
const categorize_suggestions_service_1 = require("./categorize-suggestions.service");
const categories_service_1 = require("../../categories/categories.service");
const expense_bulk_service_1 = require("../../expenses/expense-bulk.service");
const category_equivalence_1 = require("../../../common/utils/category-equivalence");
const categorize_bot_plan_util_1 = require("../utils/categorize-bot-plan.util");
let CategorizeBotService = class CategorizeBotService {
    constructor(categorizeSuggestions, categoriesService, expenseBulk) {
        this.categorizeSuggestions = categorizeSuggestions;
        this.categoriesService = categoriesService;
        this.expenseBulk = expenseBulk;
    }
    async buildPlan(accountId) {
        const response = await this.categorizeSuggestions.suggest(accountId);
        const categories = await this.categoriesService.findAll(accountId);
        const namesById = new Map(categories.map((c) => [c.id, c.name]));
        const steps = (0, categorize_bot_plan_util_1.buildBotSteps)(response, namesById);
        return {
            steps,
            totalCandidates: steps.reduce((sum, s) => sum + s.expenseIds.length, 0),
            unassignedCount: response.unassigned.length,
            limitReached: response.limitReached,
        };
    }
    async applyStep(accountId, userId, step) {
        let categoryId = step.categoryId;
        let categoryName = step.name;
        if (step.isNew) {
            const existing = (await this.categoriesService.findAll(accountId));
            const equivalent = (0, category_equivalence_1.findEquivalentCategory)(step.name, existing.filter((c) => !c.type || c.type === 'expense'));
            const category = equivalent ??
                (await this.categoriesService.create(accountId, userId, {
                    name: step.name,
                    type: 'expense',
                }));
            categoryId = category.id;
            categoryName = category.name;
        }
        const result = await this.expenseBulk.bulkUpdate(accountId, {
            ids: step.expenseIds,
            categoryId: categoryId,
        });
        return { categoryName, count: result.updated };
    }
};
exports.CategorizeBotService = CategorizeBotService;
exports.CategorizeBotService = CategorizeBotService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [categorize_suggestions_service_1.CategorizeSuggestionsService,
        categories_service_1.CategoriesService,
        expense_bulk_service_1.ExpenseBulkService])
], CategorizeBotService);
//# sourceMappingURL=categorize-bot.service.js.map