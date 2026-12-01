export declare function buildExternalRef(bankId: string, row: {
    kind: string;
    date: string;
    amount: number;
    description: string;
}): string;
export declare function disambiguateRepeatedRefs<T extends {
    idx: number;
    externalRef: string;
}>(rows: T[]): T[];
