export interface CorrelationOptions {
    minFootprint: number;
    jaccard: number;
}
export declare const DEFAULT_CORRELATION: CorrelationOptions;
export declare function clusterContributors(footprints: Map<string, Set<string>>, opts?: CorrelationOptions): Map<string, string>;
export declare function distinctClusterCount(contributors: Iterable<string>, clusterMap?: Map<string, string> | null): number;
