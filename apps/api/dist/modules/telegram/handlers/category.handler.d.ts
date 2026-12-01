import { CategoriesService } from '../../categories/categories.service';
import { BotContext } from '../types';
export declare class CategoryHandler {
    private readonly categoriesService;
    private readonly logger;
    constructor(categoriesService: CategoriesService);
    handle(ctx: BotContext): Promise<void>;
    handleTypeCallback(ctx: BotContext, type: string, name: string): Promise<void>;
    handleList(ctx: BotContext): Promise<void>;
    handleDeleteCallback(ctx: BotContext, categoryId: string): Promise<void>;
    private createCategory;
}
