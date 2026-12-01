import { PrismaService } from '../../database/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { CsvGenerator } from '../reports/generators/csv-generator';
import { ExcelGenerator } from '../reports/generators/excel-generator';
import { PdfGenerator } from '../reports/generators/pdf-generator';
import { AccountGroupsService } from './account-groups.service';
import { AllAccountsService } from './all-accounts.service';
import type { ConsolidatedReportBody } from './dto/consolidated-report.dto';
export declare class ConsolidatedReportService {
    private readonly prisma;
    private readonly allAccounts;
    private readonly groups;
    private readonly subscriptions;
    private readonly csvGenerator;
    private readonly pdfGenerator;
    private readonly excelGenerator;
    constructor(prisma: PrismaService, allAccounts: AllAccountsService, groups: AccountGroupsService, subscriptions: SubscriptionsService, csvGenerator: CsvGenerator, pdfGenerator: PdfGenerator, excelGenerator: ExcelGenerator);
    generate(user: {
        id: string;
        currencyCode: string;
    }, body: ConsolidatedReportBody): Promise<{
        reportId: string;
        status: "completed";
        downloadUrl: string;
        fileName: string;
        fileSize: number;
    }>;
}
