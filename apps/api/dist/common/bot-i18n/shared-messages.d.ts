import type { EditableItem } from '../utils/receipt-item-edit';
import type { ChartRefusal } from '../../modules/charts/chart-types';
export type BotMarkup = 'html' | 'markdown';
export interface BotTOptions {
    markup: BotMarkup;
    defaultParams?: Record<string, string>;
}
export declare function createBotT(messages: Record<string, Record<string, string>>, options: BotTOptions): (key: string, lang?: string, params?: Record<string, string>) => string;
export interface CategorySplitLineItem {
    categoryName: string;
    amount: number;
}
export declare function buildCategorySplitLine(t: (key: string, lang?: string, params?: Record<string, string>) => string, splits: CategorySplitLineItem[], currencyCode: string, lang?: string): string;
export declare function buildShoppingListReconciliationLine(t: (key: string, lang?: string, params?: Record<string, string>) => string, checkedLabels: string[], lang?: string): string;
export declare function buildItemListBlock(t: (key: string, lang?: string, params?: Record<string, string>) => string, items: EditableItem[], currencyCode: string, total: number, lang?: string): string;
export interface BotDuplicateMatch {
    merchant: string | null;
    description: string | null;
    amount: number;
    currencyCode: string;
    date: string;
}
export declare function describeDuplicate(match: BotDuplicateMatch): string;
export declare function buildDuplicateLine(t: (key: string, lang?: string, params?: Record<string, string>) => string, match: BotDuplicateMatch | null | undefined, lang?: string): string;
export declare const sharedMessages: Record<string, Record<string, string>>;
export declare function refusalMessage(refusal: ChartRefusal, lang: string): string;
