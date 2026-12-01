interface DefaultCategory {
    name: string;
    icon: string;
    color: string;
    type?: 'expense' | 'income';
}
export declare function getDefaultCategories(language: string): DefaultCategory[];
export {};
