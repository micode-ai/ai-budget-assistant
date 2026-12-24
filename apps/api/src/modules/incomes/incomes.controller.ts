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
} from '@nestjs/common';
import { IncomesService } from './incomes.service';
import { IncomeBulkService } from './income-bulk.service';
import { IncomeRefundService } from './income-refund.service';
import { IncomeDocumentsService } from './income-documents.service';
import { LinkRefundDto } from './dto/link-refund.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { CreateIncomeDto, UpdateIncomeDto, IncomeFiltersDto, BulkUpdateIncomesDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';

@Controller('incomes')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class IncomesController {
  constructor(
    private readonly incomesService: IncomesService,
    private readonly incomeBulkService: IncomeBulkService,
    private readonly revisionsService: TransactionRevisionsService,
    private readonly refundService: IncomeRefundService,
    private readonly documentsService: IncomeDocumentsService,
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
