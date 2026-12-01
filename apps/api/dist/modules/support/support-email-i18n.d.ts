export interface SupportEmailCopy {
    subject: string;
    heading: string;
    greeting: (name: string) => string;
    intro: string;
    original: string;
    cta: string;
    footer: string;
    unsubscribe: string;
    unsubscribedTitle: string;
    unsubscribedBody: string;
}
export declare const SUPPORT_EMAIL_LANGS: string[];
export declare function supportEmailCopy(lang: string | null | undefined): SupportEmailCopy;
