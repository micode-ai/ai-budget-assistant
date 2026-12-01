import { PublicApiError } from './public-api-error';
export declare function encodeCursor(parts: string[]): string;
export declare function decodeCursor(c: string, arity: number): string[];
export declare function invalidCursor(): PublicApiError;
