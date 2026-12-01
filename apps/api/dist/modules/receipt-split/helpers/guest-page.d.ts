import type { GuestPageStrings } from './guest-page-i18n';
export declare function escapeHtml(s: string): string;
export declare function renderNotFoundPage(strings: GuestPageStrings): string;
export interface GuestPageItem {
    id: string;
    description: string;
    amount: number;
    sharedWith: number;
    shareBp?: number;
    flagged: boolean;
}
export type GuestPaymentStatus = 'sent' | 'opened' | 'claimed' | 'settled';
export type GuestPayInstructionKind = 'blik' | 'other' | 'cash';
export interface GuestPaymentMethodBlock {
    method: string;
    paymentLink: string | null;
    instructions: GuestPayInstructionKind | null;
    handle: string;
}
export interface GuestPageModel {
    guestName: string;
    merchant: string | null;
    dateLabel: string;
    payerName: string;
    amount: number;
    currencyCode: string;
    items: GuestPageItem[] | null;
    status: GuestPaymentStatus;
    paymentMethods: GuestPaymentMethodBlock[];
    postPaidAction: string;
    receiptUrl: string | null;
    flagAction: string;
    wholeShareFlagged: boolean;
}
export declare function buildGuestPayLink(paymentMethod: string | null | undefined, paymentHandle: string | null | undefined, amount: number, currencyCode: string): {
    paymentLink: string | null;
    instructions: GuestPayInstructionKind | null;
};
export declare function renderGuestPage(model: GuestPageModel, strings: GuestPageStrings): string;
export interface GroupPickerEntry {
    name: string;
    href: string;
}
export interface GroupPickerModel {
    merchant: string | null;
    entries: GroupPickerEntry[];
}
export declare function renderGroupPickerPage(model: GroupPickerModel, strings: GuestPageStrings): string;
export interface GroupConfirmModel {
    name: string;
    yesHref: string;
    noHref: string;
}
export declare function renderGroupConfirmPage(model: GroupConfirmModel, strings: GuestPageStrings): string;
