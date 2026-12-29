import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InstallmentsService } from './installments.service';
import {
  CreateInstallmentPlanDto,
  LinkInstallmentPaymentsDto,
  PayInstallmentDto,
  PayOffInstallmentDto,
  PayoffCandidatesQueryDto,
  UndoInstallmentPaymentDto,
  UpdateInstallmentPlanDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

@Controller('installments')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class InstallmentsController {
  constructor(private readonly service: InstallmentsService) {}

  @Post()
  @UseGuards(new ViewerBlockGuard())
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateInstallmentPlanDto) {
    return this.service.create(req.accountId, req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest, @Query('status') status?: string) {
    return this.service.findAll(req.accountId, status);
  }

  // Declared before ':id' so 'committed' is not captured as an id.
  @Get('committed')
  committed(@Req() req: AuthenticatedRequest, @Query('from') from: string, @Query('to') to: string, @Query('scope') scope?: string) {
    if (!DATE_ONLY.test(from ?? '') || !DATE_ONLY.test(to ?? '')) {
      throw new BadRequestException('from and to must be YYYY-MM-DD');
    }
    return this.service.committedBetween(req.accountId, from, to, scope === 'purchases');
  }

  @Get('by-expense/:expenseId')
  findByExpense(@Req() req: AuthenticatedRequest, @Param('expenseId') expenseId: string) {
    return this.service.findByExpense(req.accountId, expenseId);
  }

  @Get(':id')
  findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.findOne(req.accountId, id);
  }

  @Post(':id/payments/:paymentId/pay')
  @UseGuards(new ViewerBlockGuard())
  pay(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: PayInstallmentDto,
  ) {
    return this.service.markPaid(req.accountId, req.user.id, id, paymentId, dto);
  }

  @Get(':id/matches')
  matches(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.findMatches(req.accountId, req.user.id, id);
  }

  @Post(':id/link')
  @UseGuards(new ViewerBlockGuard())
  link(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: LinkInstallmentPaymentsDto) {
    return this.service.linkExpenses(req.accountId, req.user.id, id, dto.links);
  }

  @Get(':id/payoff-candidates')
  payoffCandidates(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query() query: PayoffCandidatesQueryDto,
  ) {
    return this.service.payoffCandidates(req.accountId, req.user.id, id, query);
  }

  @Post(':id/payoff')
  @UseGuards(new ViewerBlockGuard())
  payOff(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: PayOffInstallmentDto) {
    return this.service.payOff(req.accountId, req.user.id, id, dto);
  }

  @Patch(':id')
  @UseGuards(new ViewerBlockGuard())
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateInstallmentPlanDto) {
    return this.service.update(req.accountId, id, dto);
  }

  @Post(':id/payments/:paymentId/undo')
  @UseGuards(new ViewerBlockGuard())
  undo(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: UndoInstallmentPaymentDto,
  ) {
    return this.service.undoPayment(req.accountId, id, paymentId, dto.removeExpense);
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.cancel(req.accountId, id);
  }
}
