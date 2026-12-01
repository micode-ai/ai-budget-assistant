export declare function cosineSimilarity(a: number[], b: number[]): number;
export interface VectorCandidate<T> {
    id: T;
    vector: number[];
    meta?: unknown;
}
export interface VectorMatch<T> {
    id: T;
    similarity: number;
    meta?: unknown;
}
export declare function bestMatch<T>(query: number[], candidates: VectorCandidate<T>[], threshold: number): VectorMatch<T> | null;
