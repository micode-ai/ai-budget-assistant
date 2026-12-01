import { type CategorySplitLineItem } from '../../../common/bot-i18n/shared-messages';
import type { EditableItem } from '../../../common/utils/receipt-item-edit';
export declare const t: (key: string, lang?: string, params?: Record<string, string>) => string;
export type { CategorySplitLineItem };
export declare function buildCategorySplitLine(splits: CategorySplitLineItem[], currencyCode: string, lang?: string): string;
export declare function buildItemListBlock(items: EditableItem[], currencyCode: string, total: number, lang?: string): string;
export declare function buildShoppingListReconciliationLine(checkedLabels: string[], lang?: string): string;
