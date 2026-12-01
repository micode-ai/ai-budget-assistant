import { PrismaService } from '../../database/prisma.service';
import type { ShoppingList, ShoppingListItem, CreateShoppingListDto, UpdateShoppingListDto, CreateShoppingListItemDto, UpdateShoppingListItemDto, RestockSuggestion, DealSuggestion, ShoppingListGuestLinkResponse, ShoppingItemPriceHint } from '@budget/shared-types';
export declare class ShoppingListService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getLists(accountId: string, userId: string): Promise<ShoppingList[]>;
    createList(accountId: string, userId: string, dto: CreateShoppingListDto): Promise<ShoppingList>;
    private resolveList;
    private resolveItem;
    updateList(accountId: string, id: string, dto: UpdateShoppingListDto): Promise<ShoppingList>;
    deleteList(accountId: string, id: string): Promise<void>;
    createGuestLink(accountId: string, id: string): Promise<ShoppingListGuestLinkResponse>;
    revokeGuestLink(accountId: string, id: string): Promise<void>;
    addItem(accountId: string, userId: string, listId: string, dto: CreateShoppingListItemDto): Promise<ShoppingListItem>;
    addItemsByName(accountId: string, userId: string, names: string[]): Promise<{
        listId: string;
        listName: string;
        addedLabels: string[];
    }>;
    removeItemsByName(accountId: string, names: string[]): Promise<{
        removedLabels: string[];
        notFoundLabels: string[];
    }>;
    reconcileWithReceipt(accountId: string, lines: Array<{
        description?: string | null;
        canonicalName?: string | null;
    }>): Promise<{
        checkedLabels: string[];
    }>;
    private resolveOrCreateDefaultForAdd;
    updateItem(accountId: string, itemId: string, dto: UpdateShoppingListItemDto): Promise<ShoppingListItem>;
    deleteItem(accountId: string, itemId: string): Promise<void>;
    clearChecked(accountId: string, listId: string): Promise<{
        cleared: number;
    }>;
    getRestockSuggestions(accountId: string): Promise<RestockSuggestion[]>;
    getPriceHint(accountId: string, name: string): Promise<ShoppingItemPriceHint | null>;
    getDeals(accountId: string): Promise<DealSuggestion[]>;
}
