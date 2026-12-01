import { AuthenticatedRequest } from '../../common/types';
import { ShoppingListService } from './shopping-list.service';
import { ShoppingListTemplateService } from './shopping-list-template.service';
import { CreateListDto, UpdateListDto, CreateItemDto, UpdateItemDto, CreateTemplateDto, UpdateTemplateDto, ApplyTemplateDto, PriceHintQueryDto } from './dto';
export declare class ShoppingListController {
    private readonly service;
    private readonly templates;
    constructor(service: ShoppingListService, templates: ShoppingListTemplateService);
    getLists(req: AuthenticatedRequest): Promise<import("@budget/shared-types").ShoppingList[]>;
    createList(req: AuthenticatedRequest, dto: CreateListDto): Promise<import("@budget/shared-types").ShoppingList>;
    getSuggestions(req: AuthenticatedRequest): Promise<import("@budget/shared-types").RestockSuggestion[]>;
    getDeals(req: AuthenticatedRequest): Promise<import("@budget/shared-types").DealSuggestion[]>;
    getPriceHint(req: AuthenticatedRequest, query: PriceHintQueryDto): Promise<import("@budget/shared-types").ShoppingItemPriceHint | null>;
    getTemplates(req: AuthenticatedRequest): Promise<import("@budget/shared-types").ShoppingListTemplate[]>;
    createTemplate(req: AuthenticatedRequest, dto: CreateTemplateDto): Promise<import("@budget/shared-types").ShoppingListTemplate>;
    applyTemplate(req: AuthenticatedRequest, templateId: string, dto: ApplyTemplateDto): Promise<import("@budget/shared-types").ApplyShoppingListTemplateResponse>;
    renameTemplate(req: AuthenticatedRequest, templateId: string, dto: UpdateTemplateDto): Promise<import("@budget/shared-types").ShoppingListTemplate>;
    deleteTemplate(req: AuthenticatedRequest, templateId: string): Promise<void>;
    updateItem(req: AuthenticatedRequest, itemId: string, dto: UpdateItemDto): Promise<import("@budget/shared-types").ShoppingListItem>;
    deleteItem(req: AuthenticatedRequest, itemId: string): Promise<void>;
    addItem(req: AuthenticatedRequest, id: string, dto: CreateItemDto): Promise<import("@budget/shared-types").ShoppingListItem>;
    clearChecked(req: AuthenticatedRequest, id: string): Promise<{
        cleared: number;
    }>;
    createGuestLink(req: AuthenticatedRequest, id: string): Promise<import("@budget/shared-types").ShoppingListGuestLinkResponse>;
    revokeGuestLink(req: AuthenticatedRequest, id: string): Promise<void>;
    updateList(req: AuthenticatedRequest, id: string, dto: UpdateListDto): Promise<import("@budget/shared-types").ShoppingList>;
    deleteList(req: AuthenticatedRequest, id: string): Promise<void>;
}
