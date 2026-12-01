type Lang = string;
export declare const INBOUND_PUSH_LANGUAGES: string[];
export declare const inboundMailPush: {
    receiptsTitle: (n: number) => (lang: Lang) => string;
    receiptsBody: () => (lang: Lang) => string;
    verificationTitle: () => (lang: Lang) => string;
    verificationBody: () => (lang: Lang) => string;
    quotaTitle: () => (lang: Lang) => string;
    quotaBody: () => (lang: Lang) => string;
};
export {};
