import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { IncomesService } from './incomes.service';
import { IncomeBulkService } from './income-bulk.service';
import { IncomeRefundService } from './income-refund.service';
import { IncomeDocumentsService } from './income-documents.service';
import { IncomeVaultService } from './income-vault.service';
import { LinkRefundDto } from './dto/link-refund.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { CreateIncomeDto, UpdateIncomeDto, IncomeFiltersDto, BulkUpdateIncomesDto, IncomeVaultFiltersDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';

@Controller('incomes')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class IncomesController {
  private readonly logger = new Logger(IncomesController.name);

  constructor(
    private readonly incomesService: IncomesService,
    private readonly incomeBulkService: IncomeBulkService,
    private readonly revisionsService: TransactionRevisionsService,
    private readonly refundService: IncomeRefundService,
    private readonly documentsService: IncomeDocumentsService,
    private readonly vaultService: IncomeVaultService,
  ) {}

  @Post()
  @UseGuards(new ViewerBlockGuard())
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateIncomeDto) {
    return this.incomesService.create(req.accountId, req.user.id, dto);
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest, @Query() filters: IncomeFiltersDto) {
    return this.incomesService.findAll(req.accountId, filters);
  }

  // MUST be declared before @Patch(':id') — Express matches routes in
  // declaration order, and a :id route placed first would capture
  // "/incomes/bulk" as id="bulk" and silently no-op the bulk update
  // (same trap expenses.controller.ts already documents, ABA-166).
  @Patch('bulk')
  @UseGuards(new ViewerBlockGuard())
  async bulkUpdate(@Req() req: AuthenticatedRequest, @Body() dto: BulkUpdateIncomesDto) {
    return this.incomeBulkService.bulkUpdate(req.accountId, dto);
  }

  // ---- Documents (payslip / invoice). Only the member who added the income reaches them. ----

  // Declared before @Get(':id'), or :id captures it.
  @Get('document-marks')
  async documentMarks(@Req() req: AuthenticatedRequest) {
    return this.documentsService.marks(req.accountId, req.user.id);
  }

  // The vault's income side: both declared before @Get(':id'), or :id captures "documents".
  @Get('documents')
  async vaultDocuments(@Req() req: AuthenticatedRequest, @Query() filters: IncomeVaultFiltersDto) {
    return this.vaultService.list(req.accountId, req.user.id, filters);
  }

  @Get('documents/export')
  async exportDocuments(
    @Req() req: AuthenticatedRequest,
    @Query() filters: IncomeVaultFiltersDto,
    @Res() res: Response,
  ) {
    const plan = await this.vaultService.plan(req.accountId, req.user.id, filters);
    this.vaultService.assertNotEmpty(plan);
    const from = filters.startDate?.slice(0, 10) ?? 'all';
    const to = filters.endDate?.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
    res.status(200);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="income_${from}_${to}.zip"`);
    res.setHeader('X-Export-Count', String(plan.files.length));
    res.setHeader('X-Export-Truncated', String(plan.truncated));
    res.setHeader('X-Export-Skipped-Encrypted', String(plan.skippedEncrypted));
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Count, X-Export-Truncated, X-Export-Skipped-Encrypted');
    try {
      await this.vaultService.stream(req.accountId, req.user.id, plan, res);
      res.end();
    } catch (e) {
      // Headers are already out: kill the connection, never a truncated archive that looks valid.
      this.logger.warn(`Income export aborted: ${e instanceof Error ? e.message : String(e)}`);
      res.destroy();
    }
  }

  @Get(':id/documents')
  async listDocuments(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.documentsService.list(req.accountId, req.user.id, id);
  }

  @Post(':id/documents')
  @UseGuards(new ViewerBlockGuard())
  async addDocument(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { name: string; mimeType: string; dataBase64: string },
  ) {
    // An inline-typed body skips the whitelist: pick the fields, never spread.
    return this.documentsService.add(req.accountId, req.user.id, id, {
      name: body.name,
      mimeType: body.mimeType,
      dataBase64: body.dataBase64,
    });
  }

  @Get(':id/documents/:docId')
  async getDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.documentsService.get(req.accountId, req.user.id, id, docId);
  }

  @Delete(':id/documents/:docId')
  @UseGuards(new ViewerBlockGuard())
  async deleteDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.documentsService.remove(req.accountId, req.user.id, id, docId);
  }

  @Get(':id/refund-candidates')
  async refundCandidates(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.refundService.candidates(req.accountId, id);
  }

  @Put(':id/refund-link')
  @UseGuards(new ViewerBlockGuard())
  async linkRefund(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: LinkRefundDto) {
    return this.refundService.link(req.accountId, id, dto.expenseId);
  }

  @Delete(':id/refund-link')
  @UseGuards(new ViewerBlockGuard())
  async unlinkRefund(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.refundService.unlink(req.accountId, id);
  }

  @Get(':id/revisions')
  async revisions(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const income = await this.incomesService.findOne(req.accountId, id);
    return this.revisionsService.list(req.accountId, 'income', income.id);
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.incomesService.findOne(req.accountId, id);
  }

  @Patch(':id')
  @UseGuards(new ViewerBlockGuard())
  async update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateIncomeDto) {
    return this.incomesService.update(req.accountId, id, dto, req.user.id);
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.incomesService.remove(req.accountId, id);
  }
}
