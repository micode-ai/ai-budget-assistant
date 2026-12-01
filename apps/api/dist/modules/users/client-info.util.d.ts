export interface ClientInfo {
    appVersion: string;
    appPlatform: 'android' | 'ios' | 'web';
}
type HeaderValue = string | string[] | undefined;
export declare function parseClientInfo(headers: Record<string, HeaderValue> | undefined): ClientInfo | null;
export {};
