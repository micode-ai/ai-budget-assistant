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
var CategoryHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategoryHandler = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const ioredis_1 = require("ioredis");
const client_1 = require("@prisma/client");
const categories_service_1 = require("../../categories/categories.service");
const whatsapp_client_service_1 = require("../whatsapp-client.service");
const types_1 = require("../types");
const i18n_1 = require("../helpers/i18n");
let CategoryHandler = CategoryHandler_1 = class CategoryHandler {
    constructor(categoriesService, whatsappClient, redis) {
        this.categoriesService = categoriesService;
        this.whatsappClient = whatsappClient;
        this.redis = redis;
        this.logger = new common_1.Logger(CategoryHandler_1.name);
    }
    async handle(args, userState) {
        try {
            const { waPhoneNumber, language } = userState;
            if (userState.accountRole === 'viewer') {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('viewerRestricted', language));
                return;
            }
            if (!args || !args.trim()) {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryUsage', language));
                return;
            }
            const parts = args.trim().split(/\s+/);
            const firstWord = parts[0].toLowerCase();
            let type = null;
            let name;
            if (firstWord === 'expense' || firstWord === 'income') {
                type = firstWord;
                name = parts.slice(1).join(' ').trim();
                if (!name) {
                    await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryNameRequired', language));
                    return;
                }
            }
            else {
                name = args.trim();
            }
            if (name.length > 50) {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryNameTooLong', language));
                return;
            }
            if (type) {
                await this.createCategory(type, name, userState);
            }
            else {
                const shortId = (0, crypto_1.randomUUID)().slice(0, 8);
                await this.redis.set(`wa:cat:${shortId}`, name, 'EX', 600);
                await this.whatsappClient.sendButtons(waPhoneNumber, (0, i18n_1.t)('categoryChooseType', language, { name }), [
                    { id: `cat_e--${shortId}`, title: (0, i18n_1.t)('categoryExpenseBtn', language) },
                    { id: `cat_i--${shortId}`, title: (0, i18n_1.t)('categoryIncomeBtn', language) },
                ]);
            }
        }
        catch (error) {
            this.logger.error(`Error in CategoryHandler.handle: ${error}`);
            await this.whatsappClient.sendText(userState.waPhoneNumber, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleList(userState) {
        try {
            const { waPhoneNumber, language } = userState;
            const categories = await this.categoriesService.findAll(userState.accountId);
            if (categories.length === 0) {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryNone', language));
                return;
            }
            const custom = categories.filter((c) => !c.isSystem);
            if (custom.length === 0) {
                const lines = categories.map((c) => {
                    const emoji = c.type === 'expense' ? '💰' : '📈';
                    return `${emoji} ${c.name}`;
                });
                await this.whatsappClient.sendText(waPhoneNumber, `*${(0, i18n_1.t)('categoriesTitle', language)}*\n\n${lines.join('\n')}`);
                return;
            }
            if (custom.length > 10) {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryTooMany', language, { count: String(custom.length) }));
                return;
            }
            await this.whatsappClient.sendList(waPhoneNumber, (0, i18n_1.t)('categoriesTitle', language), (0, i18n_1.t)('categoryDeleteBtn', language), custom.map((c) => ({
                id: `cat_d--${c.id}`,
                title: `${c.type === 'expense' ? '💰' : '📈'} ${c.name}`.slice(0, 24),
                description: c.type === 'expense'
                    ? (0, i18n_1.t)('categoryTypeExpense', language)
                    : (0, i18n_1.t)('categoryTypeIncome', language),
            })));
        }
        catch (error) {
            this.logger.error(`Error in CategoryHandler.handleList: ${error}`);
            await this.whatsappClient.sendText(userState.waPhoneNumber, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleTypeCallback(type, shortId, userState) {
        try {
            const { waPhoneNumber, language } = userState;
            const name = await this.redis.get(`wa:cat:${shortId}`);
            if (!name) {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryExpired', language));
                return;
            }
            await this.createCategory(type, name, userState);
            await this.redis.del(`wa:cat:${shortId}`);
        }
        catch (error) {
            this.logger.error(`Error in CategoryHandler.handleTypeCallback: ${error}`);
            await this.whatsappClient.sendText(userState.waPhoneNumber, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async handleDeleteCallback(categoryId, userState) {
        try {
            const { waPhoneNumber, language } = userState;
            await this.categoriesService.remove(userState.accountId, categoryId);
            await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryDeleted', language));
        }
        catch (error) {
            this.logger.error(`Error in CategoryHandler.handleDeleteCallback: ${error}`);
            await this.whatsappClient.sendText(userState.waPhoneNumber, (0, i18n_1.t)('somethingWrong', userState.language));
        }
    }
    async createCategory(type, name, userState) {
        const { waPhoneNumber, language, accountId, userId } = userState;
        try {
            const category = await this.categoriesService.create(accountId, userId, { name, type });
            const emoji = type === 'expense' ? '💰' : '📈';
            await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryCreated', language, { emoji, name: category.name, type }));
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                await this.whatsappClient.sendText(waPhoneNumber, (0, i18n_1.t)('categoryAlreadyExists', language, { name, type }));
                return;
            }
            throw error;
        }
    }
};
exports.CategoryHandler = CategoryHandler;
exports.CategoryHandler = CategoryHandler = CategoryHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(types_1.WA_REDIS)),
    __metadata("design:paramtypes", [categories_service_1.CategoriesService,
        whatsapp_client_service_1.WhatsAppClientService,
        ioredis_1.default])
], CategoryHandler);
//# sourceMappingURL=category.handler.js.map