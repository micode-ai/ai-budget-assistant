import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { ChildrenService } from './children.service';
export interface StatementLine {
    expenseId: string;
    date: string;
    merchant: string | null;
    description: string | null;
    categoryName: string | null;
    amount: number;
    currencyCode: string;
    converted: number | null;
    kind: 'whole' | 'line';
}
export interface StatementReceipt {
    expenseId: string;
    date: string;
    merchant: string | null;
}
export type ReceiptImageLoader = (expenseIds: string[]) => Promise<Map<string, Buffer | Buffer[]>>;
export interface StatementData {
    childName: string;
    accountName: string;
    from: string;
    to: string;
    locale: string;
    currencyCode: string;
    generatedAt: Date;
    total: number;
    byCategory: Array<{
        categoryId: string | null;
        name: string | null;
        amount: number;
    }>;
    byMonth: Array<{
        month: string;
        amount: number;
    }>;
    lines: StatementLine[];
    fxApproximate: boolean;
    receipts: StatementReceipt[];
    receiptsOmitted: number;
}
export interface ReceiptLimits {
    maxReceipts: number;
    maxTotalBytes: number;
    maxImageBytes: number;
}
export declare function receiptLimits(): ReceiptLimits;
export declare function selectReceipts(candidates: Array<{
    id: string;
    size: number;
    largest?: number;
}>, limits?: ReceiptLimits): {
    ids: string[];
    omitted: number;
};
export declare const STATEMENT_MAX_MONTHS = 24;
export declare function statementRange(from: string, to: string): {
    fromDate: Date;
    toDate: Date;
};
export declare class ChildStatementService {
    private readonly prisma;
    private readonly children;
    private readonly exchangeRates;
    constructor(prisma: PrismaService, children: ChildrenService, exchangeRates: ExchangeRateService);
    generate(accountId: string, childId: string, from: string, to: string, currencyCode: string, locale: string): Promise<Buffer>;
    build(accountId: string, childIdOrClientId: string, from: string, to: string, currencyCode: string, locale: string): Promise<StatementData>;
    private linesFor;
    private planReceipts;
    loadReceiptImages(accountId: string, ids: string[]): Promise<Map<string, Buffer[]>>;
}
