import type { RealSalaryResponse } from '@budget/shared-types';
export declare const BRIEF_LANGS: readonly string[];
export declare function sourcesLine(data: RealSalaryResponse, lang: string): string;
export declare class RealSalaryBriefPdf {
    render(data: RealSalaryResponse, lang: string): Promise<Buffer>;
}
