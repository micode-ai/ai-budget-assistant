import type { ReceiptImageLoader, StatementData } from './child-statement.service';
export type StatementT = (key: string, params?: Record<string, string | number>) => string;
export declare const STATEMENT_FOOTER: Record<string, string>;
export declare function childStatementTranslator(locale: string): StatementT;
export declare const RECEIPT_MAX_WIDTH_PX = 800;
export declare const RECEIPT_BATCH_SIZE = 20;
export declare function renderChildStatementPdf(data: StatementData, t: StatementT, loadImages?: ReceiptImageLoader): Promise<Buffer>;
