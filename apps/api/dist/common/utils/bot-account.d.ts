export interface AccountInfo {
    id: string;
    name: string;
    currencyCode: string;
}
export declare function mentionsAccountName(message: string, name: string): boolean;
export declare function resolveAccountFromMessage(message: string, accounts: AccountInfo[], currentAccountId: string): {
    resolvedAccountId: string;
    resolvedAccountName: string | null;
    wasOverridden: boolean;
};
export declare function accountFooter(t: (key: string, lang?: string, params?: Record<string, string>) => string, lang: string | undefined, account: {
    name: string;
    multiAccount: boolean;
    fromMessage?: boolean;
}, escape?: (s: string) => string): string;
