import type { ImportReportResponse } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
export declare class ImportReportService {
    private readonly prisma;
    private readonly exchangeRateService;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService);
    getReport(accountId: string, baseCurrency: string, batchId: string): Promise<ImportReportResponse>;
}
