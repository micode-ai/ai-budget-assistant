import type { RestockSuggestion } from '@budget/shared-types';
export declare function predictRestock(purchasesByProduct: Map<string, Date[]>, now?: Date): RestockSuggestion[];
