export declare const TRACKED_FIELDS: readonly ["amount", "currencyCode", "categoryId", "description", "merchant", "date"];
export declare const TIER1_ENCRYPTED_FIELDS: ReadonlySet<string>;
export type RevisionChanges = Record<string, {
    from: unknown;
    to: unknown;
}>;
export declare function diffTransaction(before: Record<string, unknown>, after: Record<string, unknown>, opts?: {
    textEncrypted?: boolean;
}): RevisionChanges | null;
