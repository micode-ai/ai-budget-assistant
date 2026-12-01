export declare const DEFAULT_PAGINATE_BATCH_SIZE = 500;
export declare function paginateById<T extends {
    id: string;
}>(fetchPage: (cursor: string | undefined) => Promise<T[]>, batchSize?: number): AsyncGenerator<T[]>;
