export type DateFormat = 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD' | 'MM/DD/YYYY';
export declare function parsePolishDate(raw: string, format?: DateFormat): string;
export declare function inferSlashDateOrder(raws: string[]): 'auto' | 'MM/DD/YYYY';
