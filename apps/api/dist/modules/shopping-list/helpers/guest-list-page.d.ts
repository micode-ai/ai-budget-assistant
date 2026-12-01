import type { GuestListPageStrings } from './guest-list-page-i18n';
export declare function escapeHtml(s: string): string;
export declare function renderListNotFoundPage(strings: GuestListPageStrings): string;
export interface GuestListPageItem {
    id: string;
    rawLabel: string;
    quantity: number;
    unitPrice: number | null;
    isChecked: boolean;
}
export interface GuestListPageModel {
    listName: string;
    currencyCode: string;
    items: GuestListPageItem[];
    toggleActionBase: string;
}
export declare function formatGuestMoney(amount: number, currencyCode: string, locale: string): string;
export declare function renderGuestListPage(model: GuestListPageModel, strings: GuestListPageStrings): string;
