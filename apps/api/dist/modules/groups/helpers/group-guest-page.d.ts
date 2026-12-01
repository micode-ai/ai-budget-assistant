import type { GroupGuestStrings } from './group-guest-page-i18n';
export type CtaMoment = 'added' | 'form' | 'settled';
export interface GuestMemberView {
    id: string;
    name: string;
    balance: number;
}
export interface GuestTransferPay {
    link: string | null;
    method: string;
    handle: string;
    textOnly: boolean;
}
export interface GuestTransferView {
    fromId: string;
    toId: string;
    fromName: string;
    toName: string;
    amount: number;
    maxAmount: number;
    canSettle: boolean;
    iAmReceiver: boolean;
    pay: GuestTransferPay | null;
}
export type GuestActivityView = {
    kind: 'expense';
    id: string;
    description: string;
    amount: number;
    original: {
        amount: number;
        currencyCode: string;
        manualRate?: boolean;
    } | null;
    date: string;
    paidByName: string;
    addedByName: string | null;
    deleted: boolean;
    canDelete: boolean;
} | {
    kind: 'settlement';
    id: string;
    fromName: string;
    toName: string;
    amount: number;
    voided: boolean;
    canVoid: boolean;
} | {
    kind: 'event';
    id: string;
    subjectName: string;
    targetName: string;
};
export interface GuestClaimReceiptView {
    id: string;
    description: string;
    amount: number;
    itemCurrency: string;
    payerName: string;
    openUntil: string;
    myTotal: number;
    lines: {
        id: string;
        name: string;
        price: number;
        claimants: number;
        handSplit: boolean;
        mine: boolean;
        myPart: number;
    }[];
}
export interface GroupPageModel {
    token: string;
    lang: string;
    groupName: string;
    emoji: string | null;
    currencyCode: string;
    entryCurrencies: string[];
    archived: boolean;
    me: null | {
        id: string;
        name: string;
        csrf: string;
        paymentMethod: string | null;
        paymentHandle: string | null;
        restoreCode: string | null;
    };
    claimable: {
        id: string;
        name: string;
    }[];
    members: GuestMemberView[];
    transfers: GuestTransferView[];
    ledgerVersion: number;
    activity: GuestActivityView[];
    nextBefore: string | null;
    receipts: GuestClaimReceiptView[];
    claimsOpen: boolean;
    rid: string;
    flash: string | null;
    showAndroidAppButton: boolean;
    today: string;
}
export declare function renderGroupNotFoundPage(s: GroupGuestStrings): string;
export declare function renderGroupBusyPage(s: GroupGuestStrings): string;
export declare function renderGroupInvalidPage(s: GroupGuestStrings): string;
export declare function formatAmount(amount: number, currencyCode: string): string;
export declare const FLASH_CODES: string[];
export declare function renderGroupPage(m: GroupPageModel, s: GroupGuestStrings, cta: CtaMoment | null): string;
export declare function renderGroupActivityPage(m: GroupPageModel, s: GroupGuestStrings): string;
