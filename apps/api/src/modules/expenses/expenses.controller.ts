import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Logger,
  BadRequestException,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ReceiptVaultExportService } from './receipt-vault-export.service';
import { ExpensesService } from './expenses.service';
import { ExpenseItemsService } from './expense-items.service';
import { ExpenseReceiptsService } from './expense-receipts.service';
import { ExpenseBulkService } from './expense-bulk.service';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { BudgetAlertService } from '../budgets/budget-alert.service';
import { SharedActivityService } from '../notifications/shared-activity.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { TripArchivedGuard } from '../accounts/guards/trip-archived.guard';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto, ReceiptVaultFiltersDto, CreateExpenseItemDto, UpdateExpenseItemDto, SaveReceiptImageDto, SaveReceiptPartsDto, BulkUpdateExpensesDto, MarkClearedDto, MergeExpensesDto, MoveExpenseDto, WorthItSummaryQueryDto, WorthItCheckInQueryDto, SetRecurringEndDto, SetExpenseSplitsDto } from './dto';
import { ExpenseWorthItService } from './expense-worth-it.service';
import { ExpenseDocumentsService } from './expense-documents.service';
import { AuthenticatedRequest } from '../../common/types';

@Controller('expenses')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class ExpensesController {
  private readonly logger = new Logger(ExpensesController.name);

  constructor(
    private readonly expensesService: ExpensesService,
    private readonly expenseBulkService: ExpenseBulkService,
    private readonly expenseCrossAccountService: ExpenseCrossAccountService,
    private readonly budgetAlertService: BudgetAlertService,
    private readonly sharedActivityService: SharedActivityService,
    private readonly revisionsService: TransactionRevisionsService,
    private readonly worthItService: ExpenseWorthItService,
    private readonly receiptExport: ReceiptVaultExportService,
    private readonly documentsService: ExpenseDocumentsService,
    private readonly itemsService: ExpenseItemsService,
    private readonly receiptsService: ExpenseReceiptsService,
  ) {}

  @Post()
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateExpenseDto) {
    const { expense, isNew } = await this.expensesService.create(req.accountId, req.user.id, dto);

    // Fire-and-forget notifications (only for genuinely new expenses, not upsert updates)
    if (isNew) {
      this.budgetAlertService.checkBudgetsForAccount(req.accountId, dto.currencyCode)
        .catch(e => this.logger.error('Budget alert check failed', e));
      // A private expense is announced to nobody.
      if (expense && !expense.isPrivate) {
        this.sharedActivityService.notifyExpenseCreated(
          req.accountId, req.user.id, expense.id, dto.amount, dto.currencyCode, dto.description,
        ).catch(e => this.logger.error('Shared activity notification failed', e));
      }
    }

    return expense;
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest, @Query() filters: ExpenseFiltersDto) {
    return this.expensesService.findAll(req.accountId, filters);
  }

  // Declared BEFORE `@Get(':id')`, or `receipts` is captured as an id.
  @Get('receipts/merchants')
  async listReceiptMerchants(@Req() req: AuthenticatedRequest) {
    return this.receiptsService.listReceiptMerchants(req.accountId);
  }

  // "Worth it?" reads — declared BEFORE `@Get(':id')` for the same reason.
  @Get('worth-it/summary')
  async worthItSummary(@Req() req: AuthenticatedRequest, @Query() q: WorthItSummaryQueryDto) {
    return this.worthItService.getSummary(req.accountId, q.from, q.to);
  }

  @Get('worth-it/check-in')
  async worthItCheckIn(@Req() req: AuthenticatedRequest, @Query() q: WorthItCheckInQueryDto) {
    return this.worthItService.getCheckIn(req.accountId, q.minAmount, q.limit);
  }

  /**
   * The vault's current filters as one streamed ZIP (images/PDFs + index.csv). Declared BEFORE
   * `@Get(':id')`. `@Res()` + stream: the archive is never held in memory.
   */
  @Get('receipts/export')
  async exportReceipts(
    @Req() req: AuthenticatedRequest,
    @Query() filters: ReceiptVaultFiltersDto,
    @Res() res: Response,
  ) {
    const plan = await this.receiptExport.plan(req.accountId, req.user.id, filters);
    const from = filters.startDate?.slice(0, 10) ?? 'all';
    const to = filters.endDate?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
    res.status(200);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="receipts_${from}_${to}.zip"`);
    res.setHeader('X-Export-Count', String(plan.ids.length + (plan.income?.plan.files.length ?? 0)));
    res.setHeader('X-Export-Truncated', String(plan.truncated));
    res.setHeader('X-Export-Skipped-Encrypted', String(plan.skippedEncrypted));
    res.setHeader('X-Export-Income-Truncated', String(!!plan.income?.plan.truncated));
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Count, X-Export-Truncated, X-Export-Skipped-Encrypted, X-Export-Income-Truncated');
    try {
      await this.receiptExport.stream(req.accountId, plan, res);
      res.end();
    } catch (e) {
      // Headers are already out: kill the connection so the client sees a failure, not a
      // truncated archive that looks valid.
      this.logger.warn(`Receipt export aborted: ${e instanceof Error ? e.message : String(e)}`);
      res.destroy();
    }
  }

  @Get('receipts')
  async listReceipts(@Req() req: AuthenticatedRequest, @Query() filters: ReceiptVaultFiltersDto) {
    return this.receiptsService.listReceipts(req.accountId, filters);
  }

  @Get(':id/revisions')
  async revisions(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const expense = await this.expensesService.findOne(req.accountId, id);
    return this.revisionsService.list(req.accountId, 'expense', expense.id);
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.expensesService.findOne(req.accountId, id);
  }

  // `bulk` and `merge` MUST be declared before the `:id` PATCH/param routes below.
  // Express matches in declaration order; a `:id` route placed first would capture
  // `/expenses/bulk` and `/expenses/merge` as id="bulk"/"merge" and silently break them.
  // Covered by expenses.controller.spec.ts.
  @Patch('bulk')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async bulkUpdate(@Req() req: AuthenticatedRequest, @Body() dto: BulkUpdateExpensesDto) {
    return this.expenseBulkService.bulkUpdate(req.accountId, dto);
  }

  // ABA-944: declared before `:id` like `bulk`.
  @Patch('cleared')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async markCleared(@Req() req: AuthenticatedRequest, @Body() dto: MarkClearedDto) {
    return this.expenseBulkService.markCleared(req.accountId, dto.ids, dto.cleared ?? true);
  }

  @Post('merge')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async mergeExpenses(@Req() req: AuthenticatedRequest, @Body() dto: MergeExpensesDto) {
    return this.expenseCrossAccountService.mergeExpenses(req.accountId, req.user.id, dto);
  }

  @Patch(':id')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateExpenseDto) {
    const expense = await this.expensesService.update(req.accountId, id, dto, req.user.id);

    // Re-check budget alerts if amount or currency changed
    if (expense && (dto.amount !== undefined || dto.currencyCode !== undefined)) {
      this.budgetAlertService.checkBudgetsForAccount(req.accountId, expense.currencyCode)
        .catch(e => this.logger.error('Budget alert check failed', e));
    }

    return expense;
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.expensesService.remove(req.accountId, id);
  }

  @Patch(':id/stop-recurring')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async stopRecurring(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.expensesService.stopRecurring(req.accountId, id);
  }

  @Patch(':id/recurring-end')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async setRecurringEnd(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: SetRecurringEndDto) {
    return this.expensesService.setRecurringEnd(req.accountId, id, dto.endsOn);
  }

  // Move an expense to another account the caller can edit. Source-side viewer/trip
  // guards apply here; the target-account membership + role is validated in the service.
  @Post(':id/move')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async move(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: MoveExpenseDto,
  ) {
    return this.expenseCrossAccountService.moveToAccount(req.accountId, req.user.id, id, dto);
  }

  // ---- Expense Items ----

  @Get(':id/items')
  async getItems(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.itemsService.getItems(req.accountId, id);
  }

  @Post(':id/items')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async createItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: CreateExpenseItemDto,
  ) {
    const created = await this.itemsService.createItem(req.accountId, id, dto);
    this.recheckBudgetsAfterItemEdit(req.accountId, id, dto.expenseAmount);
    return created;
  }

  @Patch(':id/items/:itemId')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateExpenseItemDto,
  ) {
    const updated = await this.itemsService.updateItem(req.accountId, id, itemId, dto);
    this.recheckBudgetsAfterItemEdit(req.accountId, id, dto.expenseAmount);
    return updated;
  }

  @Delete(':id/items/:itemId')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async removeItem(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    // ABA-886: the expense's new total, as on create/update. A query param because
    // a DELETE carries no body. Absent = the amount is left alone (older apps).
    @Query('expenseAmount') expenseAmountRaw?: string,
  ) {
    let expenseAmount: number | undefined;
    if (expenseAmountRaw !== undefined && expenseAmountRaw !== '') {
      expenseAmount = Number(expenseAmountRaw);
      if (!Number.isFinite(expenseAmount) || expenseAmount < 0) {
        throw new BadRequestException('expenseAmount must be a non-negative number');
      }
    }
    const result = await this.itemsService.removeItem(req.accountId, id, itemId, expenseAmount);
    this.recheckBudgetsAfterItemEdit(req.accountId, id, expenseAmount);
    return result;
  }

  /** A line edit that moved the total gets the same budget re-check as an amount edit. */
  private recheckBudgetsAfterItemEdit(accountId: string, id: string, expenseAmount: number | undefined): void {
    if (expenseAmount === undefined) return;
    this.expensesService
      .findOne(accountId, id)
      .then((expense) => this.budgetAlertService.checkBudgetsForAccount(accountId, expense.currencyCode))
      .catch((e) => this.logger.warn('Budget alert check after item edit failed', e));
  }

  // ---- Receipt Image ----

  @Get(':id/receipt-image')
  async getReceiptImage(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.receiptsService.getReceiptImage(req.accountId, id);
  }

  @Put(':id/receipt-image')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async saveReceiptImage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: SaveReceiptImageDto,
  ) {
    return this.receiptsService.saveReceiptImage(req.accountId, id, dto.imageBase64, dto.mimeType);
  }

  @Delete(':id/receipt-image')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async deleteReceiptImage(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.receiptsService.deleteReceiptImage(req.accountId, id);
  }

  // ---- Receipt parts (a long receipt in several photos) ----

  @Get(':id/receipt-parts')
  async getReceiptParts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query('from') from?: string,
  ) {
    // `?from=2` returns only the stored parts 2..N (no part-1 bytes).
    return this.receiptsService.getReceiptParts(req.accountId, id, from === '2' ? 2 : undefined);
  }

  @Put(':id/receipt-parts')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async saveReceiptParts(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: SaveReceiptPartsDto,
  ) {
    return this.receiptsService.saveReceiptParts(req.accountId, id, dto.parts);
  }

  // ---- Documents (invoice PDF / warranty photo, ABA expense-document-attachments) ----

  @Get(':id/documents')
  async listDocuments(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.documentsService.list(req.accountId, id);
  }

  @Post(':id/documents')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async addDocument(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { name?: string; mimeType?: string; dataBase64?: string },
  ) {
    // Inline-typed body skips the whitelist pipe: pick fields explicitly.
    return this.documentsService.add(req.accountId, id, {
      name: body?.name,
      mimeType: body?.mimeType,
      dataBase64: body?.dataBase64,
    });
  }

  @Get(':id/documents/:docId')
  async getDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.documentsService.get(req.accountId, id, docId);
  }

  @Delete(':id/documents/:docId')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async deleteDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.documentsService.remove(req.accountId, id, docId);
  }

  // ---- Category Splits ----

  @Post(':id/splits')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async setSplits(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: SetExpenseSplitsDto,
  ) {
    return this.expensesService.setSplits(req.accountId, id, body.splits);
  }

  @Delete(':id/splits')
  @UseGuards(new ViewerBlockGuard(), TripArchivedGuard)
  async removeSplits(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.expensesService.removeSplits(req.accountId, id);
  }
}
