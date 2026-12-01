import type { ReceiptExpense } from '../modules/ai/services/ocr.service';
type Translate = (key: string, lang: string | undefined, params?: Record<string, string>) => string;
export declare function buildPriceCheckLine(receipt: Pick<ReceiptExpense, 'priceFindings'>, translate: Translate, lang: string | undefined): string;
export {};
