type Lang = string;
export interface GuestPageStrings {
    title: (merchant: string) => string;
    greeting: (guestName: string) => string;
    paidByLine: (payerName: string) => string;
    yourItemsHeading: string;
    sharedMarker: (count: number) => string;
    shareMarker: (percent: number) => string;
    equalShareNote: string;
    viewReceipt: string;
    yourShareLabel: string;
    payButton: (methodLabel: string) => string;
    methodLabel: (method: string) => string;
    blikInstructions: (handle: string) => string;
    otherInstructions: (handle: string) => string;
    cashInstructions: (handle: string) => string;
    noPaymentInfo: string;
    iPaidButton: string;
    claimedNotice: string;
    settledNotice: string;
    flagSomethingWrong: string;
    flagWholeShareSummary: string;
    flagNotePlaceholder: string;
    flagSubmit: string;
    flagReported: string;
    notFoundTitle: string;
    notFoundBody: string;
    poweredBy: string;
    ctaButton: string;
    getAndroid: string;
    genericMerchant: string;
    groupPickerTitle: (merchant: string) => string;
    groupPickerHint: string;
    pickedConfirmQuestion: (name: string) => string;
    pickedConfirmYes: string;
    pickedConfirmNo: string;
}
export declare function getGuestPageStrings(lang: Lang): GuestPageStrings;
interface GuestLangRequest {
    query?: Record<string, unknown>;
    headers?: Record<string, unknown>;
}
export declare function resolveGuestLang(req: GuestLangRequest | undefined | null): Lang;
export {};
