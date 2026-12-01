type Lang = string;
export interface GuestListPageStrings {
    title: (listName: string) => string;
    heading: (listName: string) => string;
    subheading: string;
    emptyList: string;
    notFoundTitle: string;
    notFoundBody: string;
    poweredBy: string;
    ctaButton: string;
    getAndroid: string;
    totalRemaining: string;
    totalAll: string;
    intlLocale: string;
}
interface GuestLangRequest {
    query?: Record<string, unknown>;
    headers?: Record<string, unknown>;
}
export declare function resolveGuestListLang(req: GuestLangRequest | undefined | null): Lang;
export declare function getGuestListPageStrings(lang: Lang): GuestListPageStrings;
export {};
