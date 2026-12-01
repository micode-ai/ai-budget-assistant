interface KeyedModel {
    findMany(args: any): PromiseLike<unknown[]>;
}
export declare function findOwnByIdempotencyKey(model: KeyedModel, ctx: {
    accountId: string;
    clientDbId: string;
}, key: string, opts: {
    noun: 'expense' | 'income' | 'budget';
    hasPlanned: boolean;
}): Promise<string | null>;
export {};
