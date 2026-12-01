export type CatalogLocale = 'en' | 'de' | 'es' | 'fr' | 'pl' | 'ru' | 'ua' | 'be' | 'nl' | 'pt' | 'br';
export interface CatalogEntry {
    key: string;
    type: 'expense' | 'income';
    icon: string;
    color: string;
    seeded: boolean;
    names: Record<CatalogLocale, string>;
}
export declare const CATEGORY_CATALOG: readonly CatalogEntry[];
export declare function catalogKeyForName(name: string, type: 'expense' | 'income'): string | null;
export declare function catalogEntry(key: string, type: 'expense' | 'income'): CatalogEntry | null;
export declare function catalogName(key: string, type: 'expense' | 'income', locale: string): string | null;
export declare function catalogNameIndex(): ReadonlyMap<string, string>;
