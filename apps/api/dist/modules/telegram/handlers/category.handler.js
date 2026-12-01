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
var CategoryHandler_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CategoryHandler = void 0;
const common_1 = require("@nestjs/common");
const telegraf_1 = require("telegraf");
const client_1 = require("@prisma/client");
const categories_service_1 = require("../../categories/categories.service");
const format_telegram_1 = require("../helpers/format-telegram");
const i18n_1 = require("../helpers/i18n");
let CategoryHandler = CategoryHandler_1 = class CategoryHandler {
    constructor(categoriesService) {
        this.categoriesService = categoriesService;
        this.logger = new common_1.Logger(CategoryHandler_1.name);
    }
    async handle(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply('Please link your account first. Use /link <code>.');
                return;
            }
            const text = (ctx.message && 'text' in ctx.message) ? ctx.message.text : '';
            const args = text.replace(/^\/category(@\w+)?\s*/, '').trim();
            if (!args) {
                await ctx.reply('<b>Create a category:</b>\n\n' +
                    '<code>/category expense Food</code>\n' +
                    '<code>/category income Salary</code>\n' +
                    '<code>/category Shopping</code> — will ask for type\n\n' +
                    'Use /categories to see all categories.', { parse_mode: 'HTML' });
                return;
            }
            if (ctx.userState.accountRole === 'viewer') {
                await ctx.reply((0, i18n_1.t)('viewerRestricted', ctx.userState.language));
                return;
            }
            const parts = args.split(/\s+/);
            const firstWord = parts[0].toLowerCase();
            let type = null;
            let name;
            if (firstWord === 'expense' || firstWord === 'income') {
                type = firstWord;
                name = parts.slice(1).join(' ').trim();
                if (!name) {
                    await ctx.reply('Please provide a category name.\n\nExample: <code>/category expense Food</code>', { parse_mode: 'HTML' });
                    return;
                }
            }
            else {
                name = args;
            }
            if (name.length > 50) {
                await ctx.reply('Category name must be 50 characters or less.');
                return;
            }
            if (type) {
                await this.createCategory(ctx, type, name);
            }
            else {
                await ctx.reply(`Choose type for category "<b>${(0, format_telegram_1.escapeHtml)(name)}</b>":`, {
                    parse_mode: 'HTML',
                    ...telegraf_1.Markup.inlineKeyboard([
                        telegraf_1.Markup.button.callback('💰 Expense', `cat_e:${name}`),
                        telegraf_1.Markup.button.callback('📈 Income', `cat_i:${name}`),
                    ]),
                });
            }
        }
        catch (error) {
            this.logger.error(`Error in /category: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply('Something went wrong. Please try again later.');
        }
    }
    async handleTypeCallback(ctx, type, name) {
        try {
            if (!ctx.userState)
                return;
            await ctx.answerCbQuery();
            await this.createCategory(ctx, type, name, true);
        }
        catch (error) {
            this.logger.error(`Error in category type callback: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.answerCbQuery('Something went wrong.');
        }
    }
    async handleList(ctx) {
        try {
            if (!ctx.userState) {
                await ctx.reply('Please link your account first. Use /link <code>.');
                return;
            }
            const categories = await this.categoriesService.findAll(ctx.userState.accountId);
            const expenseCategories = categories.filter((c) => c.type === 'expense');
            const incomeCategories = categories.filter((c) => c.type === 'income');
            let message = '<b>Categories</b>\n\n';
            if (expenseCategories.length > 0) {
                message += '💰 <b>Expense:</b>\n';
                for (const cat of expenseCategories) {
                    const system = cat.isSystem ? ' <i>(system)</i>' : '';
                    message += `  • ${(0, format_telegram_1.escapeHtml)(cat.name)}${system}\n`;
                }
                message += '\n';
            }
            if (incomeCategories.length > 0) {
                message += '📈 <b>Income:</b>\n';
                for (const cat of incomeCategories) {
                    const system = cat.isSystem ? ' <i>(system)</i>' : '';
                    message += `  • ${(0, format_telegram_1.escapeHtml)(cat.name)}${system}\n`;
                }
                message += '\n';
            }
            if (expenseCategories.length === 0 && incomeCategories.length === 0) {
                message += 'No categories found. Create one with /category';
            }
            const customCategories = categories.filter((c) => !c.isSystem);
            const buttons = customCategories.map((cat) => {
                const emoji = cat.type === 'expense' ? '💰' : '📈';
                return [telegraf_1.Markup.button.callback(`❌ ${emoji} ${cat.name}`, `cat_d:${cat.id}`)];
            });
            if (buttons.length > 0) {
                message += '<i>Tap to delete:</i>';
                await ctx.reply(message, {
                    parse_mode: 'HTML',
                    ...telegraf_1.Markup.inlineKeyboard(buttons),
                });
            }
            else {
                await ctx.reply(message, { parse_mode: 'HTML' });
            }
        }
        catch (error) {
            this.logger.error(`Error in /categories: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.reply('Something went wrong. Please try again later.');
        }
    }
    async handleDeleteCallback(ctx, categoryId) {
        try {
            if (!ctx.userState)
                return;
            await this.categoriesService.remove(ctx.userState.accountId, categoryId);
            await ctx.answerCbQuery('Category deleted');
            const categories = await this.categoriesService.findAll(ctx.userState.accountId);
            const expenseCategories = categories.filter((c) => c.type === 'expense');
            const incomeCategories = categories.filter((c) => c.type === 'income');
            let message = '<b>Categories</b>\n\n';
            if (expenseCategories.length > 0) {
                message += '💰 <b>Expense:</b>\n';
                for (const cat of expenseCategories) {
                    const system = cat.isSystem ? ' <i>(system)</i>' : '';
                    message += `  • ${(0, format_telegram_1.escapeHtml)(cat.name)}${system}\n`;
                }
                message += '\n';
            }
            if (incomeCategories.length > 0) {
                message += '📈 <b>Income:</b>\n';
                for (const cat of incomeCategories) {
                    const system = cat.isSystem ? ' <i>(system)</i>' : '';
                    message += `  • ${(0, format_telegram_1.escapeHtml)(cat.name)}${system}\n`;
                }
                message += '\n';
            }
            const customCategories = categories.filter((c) => !c.isSystem);
            const buttons = customCategories.map((cat) => {
                const emoji = cat.type === 'expense' ? '💰' : '📈';
                return [telegraf_1.Markup.button.callback(`❌ ${emoji} ${cat.name}`, `cat_d:${cat.id}`)];
            });
            if (buttons.length > 0) {
                message += '<i>Tap to delete:</i>';
                await ctx.editMessageText(message, {
                    parse_mode: 'HTML',
                    ...telegraf_1.Markup.inlineKeyboard(buttons),
                });
            }
            else {
                await ctx.editMessageText(message, { parse_mode: 'HTML' });
            }
        }
        catch (error) {
            this.logger.error(`Error deleting category: ${error}`, error instanceof Error ? error.stack : undefined);
            await ctx.answerCbQuery('Failed to delete category.');
        }
    }
    async createCategory(ctx, type, name, editMessage = false) {
        try {
            const category = await this.categoriesService.create(ctx.userState.accountId, ctx.userState.userId, { name, type });
            const emoji = type === 'expense' ? '💰' : '📈';
            const msg = `✅ Category created: ${emoji} <b>${(0, format_telegram_1.escapeHtml)(category.name)}</b> (${type})`;
            if (editMessage) {
                await ctx.editMessageText(msg, { parse_mode: 'HTML' });
            }
            else {
                await ctx.reply(msg, { parse_mode: 'HTML' });
            }
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                const msg = `❌ Category "<b>${(0, format_telegram_1.escapeHtml)(name)}</b>" already exists for ${type}.`;
                if (editMessage) {
                    await ctx.editMessageText(msg, { parse_mode: 'HTML' });
                }
                else {
                    await ctx.reply(msg, { parse_mode: 'HTML' });
                }
                return;
            }
            throw error;
        }
    }
};
exports.CategoryHandler = CategoryHandler;
exports.CategoryHandler = CategoryHandler = CategoryHandler_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [categories_service_1.CategoriesService])
], CategoryHandler);
//# sourceMappingURL=category.handler.js.map