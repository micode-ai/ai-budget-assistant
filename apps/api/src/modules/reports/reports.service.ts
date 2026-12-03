import { Injectable, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CsvGenerator } from './generators/csv-generator';
import { PdfGenerator } from './generators/pdf-generator';
import { ExcelGenerator } from './generators/excel-generator';
import { GenerateReportDto } from './dto';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { getRatesSafe } from '../../common/utils/fx';
import {
  buildCategoryTotals,
  convertRowsToBase,
  needsConversion,
} from './report-currency.util';
import type { Response } from 'express';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly csvGenerator: CsvGenerator,
    private readonly pdfGenerator: PdfGenerator,
    private readonly excelGenerator: ExcelGenerator,
    private readonly exchangeRateService: ExchangeRateService,
  ) {}

  /**
   * `baseCurrency` is the caller's display currency (`user.currencyCode`), the same
   * convention as Fat Finder (ABA-386) and Spending Story (ABA-387). It is never
   * inferred from a transaction row, and every amount is converted into it BEFORE
   * anything is summed — the totals used to add a EUR charge to a PLN report as
   * though it were zloty.
   */
  async generateReport(
    accountId: string,
    userId: string,
    dto: GenerateReportDto,
    baseCurrency = 'USD',
  ) {
    // Check encryption tier
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true, name: true, currencyCode: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (account.encryptionTier >= 2) {
      throw new ForbiddenException('Reports are unavailable for accounts with full encryption (amounts are encrypted server-side)');
    }


    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    // Query expenses
    const expenseWhere: any = {
      accountId,
      isDeleted: false,
      date: { gte: startDate, lte: endDate },
    };
    if (dto.categoryIds?.length) expenseWhere.categoryId = { in: dto.categoryIds };
    if (dto.currencyCode) expenseWhere.currencyCode = dto.currencyCode;

    const expenses = dto.includeExpenses !== false ? await this.prisma.expense.findMany({
      where: expenseWhere,
      select: {
        ...EXPENSE_NO_BLOB,
        category: { select: { name: true } },
        expenseTags: { where: { isDeleted: false }, include: { tag: { select: { name: true } } } },
        projectExpenses: { where: { isDeleted: false }, include: { project: { select: { name: true } } } },
      },
      orderBy: { date: 'desc' },
    }) : [];

    // Filter by tags if specified
    let filteredExpenses = expenses;
    if (dto.tagIds?.length) {
      filteredExpenses = expenses.filter(e =>
        e.expenseTags.some(et => dto.tagIds!.includes(et.tagId))
      );
    }
    if (dto.projectIds?.length) {
      filteredExpenses = filteredExpenses.filter(e =>
        e.projectExpenses.some(pe => dto.projectIds!.includes(pe.projectId))
      );
    }

    // Query incomes
    const incomeWhere: any = {
      accountId,
      isDeleted: false,
      date: { gte: startDate, lte: endDate },
    };
    if (dto.categoryIds?.length) incomeWhere.categoryId = { in: dto.categoryIds };
    if (dto.currencyCode) incomeWhere.currencyCode = dto.currencyCode;

    const incomes = dto.includeIncomes !== false ? await this.prisma.income.findMany({
      where: incomeWhere,
      include: {
        category: { select: { name: true } },
        incomeTags: { where: { isDeleted: false }, include: { tag: { select: { name: true } } } },
        projectIncomes: { where: { isDeleted: false }, include: { project: { select: { name: true } } } },
      },
      orderBy: { date: 'desc' },
    }) : [];

    let filteredIncomes = incomes;
    if (dto.tagIds?.length) {
      filteredIncomes = incomes.filter(i =>
        i.incomeTags.some(it => dto.tagIds!.includes(it.tagId))
      );
    }
    if (dto.projectIds?.length) {
      filteredIncomes = filteredIncomes.filter(i =>
        i.projectIncomes.some(pi => dto.projectIds!.includes(pi.projectId))
      );
    }

    // Everything is expressed in ONE currency before it is summed. Rates are only
    // fetched when the rows actually mix currencies.
    const mixesCurrencies =
      needsConversion(filteredExpenses, baseCurrency) ||
      needsConversion(filteredIncomes, baseCurrency);
    const rates = mixesCurrencies
      ? await getRatesSafe(this.exchangeRateService, baseCurrency)
      : null;

    // The rows above are all LISTED (the export is a ledger of what was recorded), but a split
    // receivable is accounted for by another row (a receipt split's debt row, a group cash leg linked by
    // the budget mirror), so it stays out of every total and the category table (ABA-660).
    const convertedExpenses = convertRowsToBase(filteredExpenses.filter((e) => !e.isSplitReceivable), baseCurrency, rates);
    const convertedIncomes = convertRowsToBase(filteredIncomes.filter((i) => !i.isSplitReceivable), baseCurrency, rates);

    const totalExpenses = convertedExpenses.total;
    const totalIncome = convertedIncomes.total;
    const fxConverted = convertedExpenses.fxConverted || convertedIncomes.fxConverted;
    const fxApproximate = convertedExpenses.fxApproximate || convertedIncomes.fxApproximate;

    if (fxApproximate) {
      this.logger.warn(
        `[Reports] account=${accountId} base=${baseCurrency}: some amounts had no rate and were excluded from the totals`,
      );
    }

    // Category breakdown (expenses only), over the converted amounts.
    const categories = buildCategoryTotals(
      convertedExpenses.rows,
      (e) => e.category?.name || '',
      totalExpenses,
    );

    const formatDate = (d: Date) => d.toISOString().split('T')[0];
    const getDesc = (desc: string | null) => desc || '';
    const getNotes = (notes: string | null) => notes || '';

    // Generate file
    let fileData: Buffer;
    let extension: string;

    if (dto.format === 'csv') {
      const rows = [
        ...filteredExpenses.map(e => ({
          date: formatDate(e.date),
          type: 'expense' as const,
          description: getDesc(e.description),
          category: (e.category?.name || ''),
          tags: e.expenseTags.map(et => et.tag.name).join('; '),
          project: e.projectExpenses[0] ? (e.projectExpenses[0].project.name) : '',
          amount: Number(e.amount),
          currency: e.currencyCode,
        })),
        ...filteredIncomes.map(i => ({
          date: formatDate(i.date),
          type: 'income' as const,
          description: getDesc(i.description),
          category: (i.category?.name || ''),
          tags: i.incomeTags.map(it => it.tag.name).join('; '),
          project: i.projectIncomes[0] ? (i.projectIncomes[0].project.name) : '',
          amount: Number(i.amount),
          currency: i.currencyCode,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date));
      fileData = this.csvGenerator.generate(rows);
      extension = 'csv';
    } else if (dto.format === 'pdf') {
      const transactions = [
        ...filteredExpenses.map(e => ({
          date: formatDate(e.date),
          type: 'expense' as const,
          description: getDesc(e.description),
          category: (e.category?.name || ''),
          amount: Number(e.amount),
          currency: e.currencyCode,
        })),
        ...filteredIncomes.map(i => ({
          date: formatDate(i.date),
          type: 'income' as const,
          description: getDesc(i.description),
          category: (i.category?.name || ''),
          amount: Number(i.amount),
          currency: i.currencyCode,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date));

      fileData = await this.pdfGenerator.generate({
        accountName: account.name,
        periodStart: formatDate(startDate),
        periodEnd: formatDate(endDate),
        totalIncome,
        totalExpenses,
        currencyCode: baseCurrency,
        locale: dto.locale,
        categories,
        transactions,
        fxConverted,
        fxApproximate,
      });
      extension = 'pdf';
    } else {
      // Excel
      const expenseRows = filteredExpenses.map(e => ({
        date: formatDate(e.date),
        description: getDesc(e.description),
        category: (e.category?.name || ''),
        tags: e.expenseTags.map(et => et.tag.name).join('; '),
        project: e.projectExpenses[0] ? (e.projectExpenses[0].project.name) : '',
        amount: Number(e.amount),
        currency: e.currencyCode,
        notes: getNotes(e.notes),
      }));

      const incomeRows = filteredIncomes.map(i => ({
        date: formatDate(i.date),
        description: getDesc(i.description),
        category: (i.category?.name || ''),
        tags: i.incomeTags.map(it => it.tag.name).join('; '),
        project: i.projectIncomes[0] ? (i.projectIncomes[0].project.name) : '',
        amount: Number(i.amount),
        currency: i.currencyCode,
        notes: getNotes(i.notes),
      }));

      fileData = await this.excelGenerator.generate({
        accountName: account.name,
        periodStart: formatDate(startDate),
        periodEnd: formatDate(endDate),
        totalIncome,
        totalExpenses,
        currencyCode: baseCurrency,
        categories,
        expenses: expenseRows,
        incomes: incomeRows,
        fxConverted,
        fxApproximate,
      });
      extension = 'xlsx';
    }

    const fileName = `report_${formatDate(startDate)}_${formatDate(endDate)}.${extension}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // Save to database
    const report = await this.prisma.generatedReport.create({
      data: {
        accountId,
        userId,
        format: dto.format,
        status: 'completed',
        fileName,
        fileData,
        fileSize: fileData.length,
        filters: {
          startDate: dto.startDate,
          endDate: dto.endDate,
          categoryIds: dto.categoryIds,
          tagIds: dto.tagIds,
          projectIds: dto.projectIds,
          currencyCode: dto.currencyCode,
          includeIncomes: dto.includeIncomes ?? true,
          includeExpenses: dto.includeExpenses ?? true,
        },
        expiresAt,
        completedAt: new Date(),
      },
    });

    return {
      reportId: report.id,
      status: 'completed',
      downloadUrl: `/reports/${report.id}/download`,
      fileName,
      fileSize: fileData.length,
    };
  }

  async listReports(accountId: string, userId: string) {
    const reports = await this.prisma.generatedReport.findMany({
      where: { userId, OR: [{ accountId }, { accountId: null }] },
      select: {
        id: true,
        format: true,
        status: true,
        fileName: true,
        fileSize: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return { reports: reports.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), expiresAt: r.expiresAt.toISOString() })) };
  }

  async downloadReport(accountId: string, userId: string, reportId: string, res: Response) {
    const report = await this.prisma.generatedReport.findFirst({
      where: { id: reportId, userId, OR: [{ accountId }, { accountId: null }] },
    });

    if (!report) throw new NotFoundException('Report not found');
    if (report.expiresAt < new Date()) throw new NotFoundException('Report has expired');
    if (!report.fileData) throw new NotFoundException('Report file not available');

    const contentTypes: Record<string, string> = {
      csv: 'text/csv',
      pdf: 'application/pdf',
      excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };

    res.setHeader('Content-Type', contentTypes[report.format] || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${report.fileName}"`);
    res.setHeader('Content-Length', report.fileData.length);
    res.send(report.fileData);
  }

  async deleteReport(accountId: string, userId: string, reportId: string) {
    const report = await this.prisma.generatedReport.findFirst({
      where: { id: reportId, userId, OR: [{ accountId }, { accountId: null }] },
    });
    if (!report) throw new NotFoundException('Report not found');
    await this.prisma.generatedReport.delete({ where: { id: reportId } });
    return { success: true };
  }

  async getPreferences(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { weeklyEmailEnabled: true, weeklyEmailDay: true, monthlyDigestEnabled: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updatePreferences(userId: string, dto: any) {
    const data: any = {};
    if (dto.weeklyEmailEnabled !== undefined) data.weeklyEmailEnabled = dto.weeklyEmailEnabled;
    if (dto.weeklyEmailDay !== undefined) data.weeklyEmailDay = dto.weeklyEmailDay;
    if (dto.monthlyDigestEnabled !== undefined) data.monthlyDigestEnabled = dto.monthlyDigestEnabled;

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: { weeklyEmailEnabled: true, weeklyEmailDay: true, monthlyDigestEnabled: true },
    });
    return user;
  }
}
