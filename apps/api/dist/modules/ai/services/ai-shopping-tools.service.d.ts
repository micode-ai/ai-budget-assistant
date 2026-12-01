import { ShoppingListService } from '../../shopping-list/shopping-list.service';
import { InflationShieldService } from '../../insights/inflation-shield.service';
import type { ChatActionResult } from '@budget/shared-types';
export declare class AiShoppingToolsService {
    private readonly shoppingListService;
    private readonly inflationShieldService;
    constructor(shoppingListService: ShoppingListService, inflationShieldService: InflationShieldService);
    executeAddToShoppingList(data: Record<string, unknown>, accountId: string, userId: string): Promise<ChatActionResult>;
    executeRemoveFromShoppingList(data: Record<string, unknown>, accountId: string): Promise<ChatActionResult>;
    executeGetShoppingSuggestions(accountId: string): Promise<ChatActionResult>;
    executeGetInflationShield(accountId: string, userId: string, baseCurrency?: string): Promise<ChatActionResult>;
}
