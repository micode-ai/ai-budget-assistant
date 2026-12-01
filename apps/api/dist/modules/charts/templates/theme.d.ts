import { toIntlLocale } from '../../../common/utils/app-locale';
export { toIntlLocale };
export declare const W = 1080;
export declare const H = 1350;
export declare const S = 3.6;
export declare const MARGIN: number;
export declare const COLORS: {
    title: string;
    secondary: string;
    axis: string;
    chip: string;
    headline: string;
    previous: string;
    brandDot: string;
    negative: string;
    income: string;
};
export declare function escapeXml(s: string): string;
export declare function truncateLabel(s: string, max?: number, fallback?: string): string;
export declare function formatAmount(amount: number, currency: string, locale: string): string;
export declare function defs(): string;
export declare function svgOpen(): string;
export declare function header(title: string, headline: string): string;
export declare function footer(lang: string, fxApproximate: boolean): string;
export declare function rankedRows(rows: {
    name: string;
    amount: number;
    pct: number;
}[], ctx: {
    lang: string;
    currency: string;
    locale: string;
}, unnamedLabel: string, opts?: {
    top?: number;
    pitch?: number;
}): string;
