import { Controller, Get, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ApiOAuth2, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../../database/prisma.service';
import { DebtsService } from '../../debts/debts.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import { ApiAccountHeader, ApiPublicErrors } from '../docs/public-api-docs.decorators';
import { ListPublicDebtsQueryDto, ListPublicSavingsGoalsQueryDto, PublicDebtSummary, PublicSavingsGoalList } from '../dto/public-extended.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import type { PublicApiRequest } from '../public-api.types';
import { readDebtSummary, readSavingsGoals } from '../public-read-extended.views';

/**
 * `GET /public/v1/debts` (`debts:read`) and `GET /public/v1/savings-goals` (`goals:read`), ABA-991.
 * Same views as the MCP `get_debt_summary` / `list_savings_goals` tools; debt totals are per currency.
 */
@ApiAccountHeader()
@Controller('public/v1')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicDebtsGoalsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly debts: DebtsService,
  ) {}

  @Get('debts')
  @ApiTags('Debts and goals')
  @RequireScopes('debts:read')
  @ApiOperation({ operationId: 'getDebtSummary' })
  @ApiOAuth2(['debts:read'], 'oauth2')
  @ApiOkResponse({ type: PublicDebtSummary, description: '' })
  @ApiPublicErrors()
  async debtSummary(@Req() req: PublicApiRequest, @Query() q: ListPublicDebtsQueryDto): Promise<PublicDebtSummary> {
    return readDebtSummary(this.debts, req.accountId, req.oauth.encryptionTier, q.include_paid ?? false);
  }

  @Get('savings-goals')
  @ApiTags('Debts and goals')
  @RequireScopes('goals:read')
  @ApiOperation({ operationId: 'listSavingsGoals' })
  @ApiOAuth2(['goals:read'], 'oauth2')
  @ApiOkResponse({ type: PublicSavingsGoalList, description: '' })
  @ApiPublicErrors()
  async savingsGoals(@Req() req: PublicApiRequest, @Query() q: ListPublicSavingsGoalsQueryDto): Promise<PublicSavingsGoalList> {
    return readSavingsGoals(this.prisma, req.accountId, q.include_closed ?? false);
  }
}
