import { PrismaService } from '../../database/prisma.service';
import type { ShoppingListTemplate, CreateShoppingListTemplateDto, UpdateShoppingListTemplateDto, ApplyShoppingListTemplateResponse } from '@budget/shared-types';
export declare const MAX_SHOPPING_LIST_TEMPLATES = 20;
export declare class ShoppingListTemplateService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(accountId: string): Promise<ShoppingListTemplate[]>;
    create(accountId: string, userId: string, dto: CreateShoppingListTemplateDto): Promise<ShoppingListTemplate>;
    private resolveTemplate;
    rename(accountId: string, id: string, dto: UpdateShoppingListTemplateDto): Promise<ShoppingListTemplate>;
    remove(accountId: string, id: string): Promise<void>;
    apply(accountId: string, userId: string, id: string, listId: string): Promise<ApplyShoppingListTemplateResponse>;
}
