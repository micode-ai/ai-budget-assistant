import { normalizeCategoryName } from './category-key.util';
export { normalizeCategoryName };
export declare function findEquivalentCategory<T extends {
    id: string;
    name: string;
    systemKey?: string | null;
}>(candidate: string, existing: readonly T[]): T | null;
