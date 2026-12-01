export interface AppConnectedParams {
    appName: string;
    accounts: string;
    count: number;
    connectedByName: string;
}
interface AppConnectedCopy {
    subject: (p: AppConnectedParams) => string;
    heading: string;
    quote: [string, string];
    body: (p: AppConnectedParams) => string;
    warning: string;
    manage: string;
}
export declare const APP_CONNECTED_LANGS: string[];
export declare function appConnectedCopy(lang: string | null | undefined): AppConnectedCopy;
export {};
