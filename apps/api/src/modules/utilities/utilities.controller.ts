import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { UtilitiesService } from './utilities.service';
import { ServiceCostService } from './service-cost.service';
import { UtilityDocumentService } from './utility-document.service';
import { AiUsageGuard } from '../subscriptions/guards/ai-usage.guard';
import { TrackAiUsage } from '../subscriptions/decorators/track-ai-usage.decorator';
import { SetBillServiceDto, ReadUtilityDocumentDto, UpsertUtilityReadingDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';

@Controller('utilities')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class UtilitiesController {
  constructor(
    private readonly utilities: UtilitiesService,
    private readonly documents: UtilityDocumentService,
    private readonly serviceCosts: ServiceCostService,
  ) {}

  /** Reads a bill or a payment schedule for the user to check. Stores nothing. */
  @Post('read-document')
  @HttpCode(200)
  @UseGuards(new ViewerBlockGuard(), AiUsageGuard)
  @TrackAiUsage('utility_doc', 1.0)
  readDocument(@Req() req: AuthenticatedRequest, @Body() dto: ReadUtilityDocumentDto) {
    return this.documents.read(req.accountId, dto);
  }

  @Get('summary')
  summary(@Req() req: AuthenticatedRequest, @Query('property') property?: string) {
    return this.utilities.getSummary(req.accountId, req.user.currencyCode || 'USD', property || undefined);
  }

  @Get('costs')
  costs(@Req() req: AuthenticatedRequest, @Query('property') property?: string) {
    return this.serviceCosts.getCosts(req.accountId, req.user.currencyCode || 'USD', property || undefined);
  }

  @Put('bill-service')
  @UseGuards(new ViewerBlockGuard())
  setBillService(@Req() req: AuthenticatedRequest, @Body() dto: SetBillServiceDto) {
    return this.serviceCosts.setService(req.accountId, req.user.id, dto.expenseId, dto.service);
  }

  @Get('readings/:expenseId')
  async reading(@Req() req: AuthenticatedRequest, @Param('expenseId') expenseId: string) {
    return (await this.utilities.findForExpense(req.accountId, expenseId)) ?? null;
  }

  @Put('readings/:expenseId')
  @UseGuards(new ViewerBlockGuard())
  upsert(@Req() req: AuthenticatedRequest, @Param('expenseId') expenseId: string, @Body() dto: UpsertUtilityReadingDto) {
    return this.utilities.upsert(req.accountId, expenseId, dto);
  }

  @Delete('readings/:expenseId')
  @UseGuards(new ViewerBlockGuard())
  remove(@Req() req: AuthenticatedRequest, @Param('expenseId') expenseId: string) {
    return this.utilities.remove(req.accountId, expenseId);
  }
}
