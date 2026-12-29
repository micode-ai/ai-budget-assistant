import { BadRequestException, Controller, Get, Post, Body, Query, UseGuards, Req } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import type { DrillDownLevel, SavingsKind } from '@budget/shared-types';

// Same "no period ⇒ whole history" convention `AiToolsService`'s
// `get_deposit_total`/`get_discount_total` use — a narrow default window is
// the known first cause of "found nothing" on a stat a user taps into with no
// period picker of its own on this specific drill-down.
const ALL_TIME_START = '2000-01-01';

/** `new Date(undefined)` is an Invalid Date, which Prisma answers with a 500. */
function parseDate(name: string, value: string | undefined): Date {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${name} must be a valid ISO 8601 date`);
  return date;
}

@Controller('analytics')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('summary')
  async getSummary(
    @Req() req: AuthenticatedRequest,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.analyticsService.getSummary(
      req.accountId,
      parseDate('startDate', startDate),
      parseDate('endDate', endDate),
      req.user.currencyCode || 'USD',
    );
  }

  @Get('items')
  async getItemBreakdown(
    @Req() req: AuthenticatedRequest,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.analyticsService.getItemBreakdown(
      req.accountId,
      parseDate('startDate', startDate),
      parseDate('endDate', endDate),
      req.user.currencyCode || 'USD',
    );
  }

  @Get('trends')
  async getTrends(
    @Req() req: AuthenticatedRequest,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.analyticsService.getTrends(
      req.accountId,
      parseDate('startDate', startDate),
      parseDate('endDate', endDate),
      req.user.currencyCode || 'USD',
    );
  }

  @Post('drill-down')
  async getDrillDown(
    @Req() req: AuthenticatedRequest,
    @Body() body: {
      level: DrillDownLevel;
      parentId?: string;
      startDate: string;
      endDate: string;
      currencyCode?: string;
      locale?: string;
    },
  ) {
    return this.analyticsService.getDrillDown(
      req.accountId,
      body.level,
      parseDate('startDate', body.startDate),
      parseDate('endDate', body.endDate),
      body.parentId,
      body.currencyCode,
      body.locale,
      req.user.timezone,
    );
  }

  @Get('by-tag')
  async getByTag(
    @Req() req: AuthenticatedRequest,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.analyticsService.getTagBreakdown(
      req.accountId,
      parseDate('startDate', startDate),
      parseDate('endDate', endDate),
      req.user.currencyCode || 'USD',
    );
  }

  @Get('by-project')
  async getByProject(@Req() req: AuthenticatedRequest) {
    return this.analyticsService.getProjectBreakdown(req.accountId, req.user.currencyCode || 'USD');
  }

  /**
   * The tappable "Discount savings"/"Deposits paid" rows on the Analytics
   * tab's Quick Insights section drill into this — the same underlying
   * columns and pure arithmetic the AI chat's `get_discount_total`/
   * `get_deposit_total` tools already read (`docs/contracts/
   * quick-insights-savings-drilldown.md`), exposed as a plain REST read
   * instead of requiring a chat round-trip.
   */
  @Get('savings-detail')
  async getSavingsDetail(
    @Req() req: AuthenticatedRequest,
    @Query('kind') kind: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    if (kind !== 'discount' && kind !== 'deposit') {
      throw new BadRequestException('kind must be "discount" or "deposit"');
    }
    const savingsKind: SavingsKind = kind;
    const start = parseDate('startDate', startDate || ALL_TIME_START);
    const end = parseDate('endDate', endDate || new Date().toISOString().slice(0, 10));
    const baseCurrency = req.user.currencyCode || 'USD';

    return savingsKind === 'deposit'
      ? this.analyticsService.getDepositSummary(req.accountId, baseCurrency, start, end)
      : this.analyticsService.getDiscountSummary(req.accountId, baseCurrency, start, end);
  }
}
