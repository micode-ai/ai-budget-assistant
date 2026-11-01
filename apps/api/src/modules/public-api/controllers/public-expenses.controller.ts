import { Controller, Get, Param, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import { ListPublicExpensesQueryDto, type PublicExpense, type PublicExpenseList } from '../dto/public-expense.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { toPublicExpense } from '../mappers/public-expense.mapper';
import { PublicApiError } from '../public-api-error';
import type { PublicApiRequest } from '../public-api.types';
import { getPublicExpense, listPublicExpenses } from '../public-expenses.query';

/**
 * `GET /public/v1/expenses` and `GET /public/v1/expenses/{id}`.
 *
 * Route order matters for later tasks: a literal sub-path (`/expenses/changes`) must be declared
 * BEFORE `@Get(':id')` in this class, or `:id` captures it.
 */
@Controller('public/v1/expenses')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicExpensesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequireScopes('expenses:read')
  async list(@Req() req: PublicApiRequest, @Query() q: ListPublicExpensesQueryDto): Promise<PublicExpenseList> {
    const tier = req.oauth.encryptionTier;
    // At tier 1 merchant/description/notes are withheld from every response; filtering on them would
    // turn the filter into an oracle for the very values withheld (rows a bot or import wrote are
    // plaintext on the server). Refuse rather than silently match nothing.
    if (tier >= 1 && (q.merchant !== undefined || q.search !== undefined)) {
      throw new PublicApiError(
        403,
        'account_encrypted',
        'This account is end-to-end encrypted: merchant and search filters are not available.',
        { fields: ['merchant', 'search'].filter((f) => q[f as 'merchant' | 'search'] !== undefined) },
      );
    }

    const page = await listPublicExpenses(this.prisma, req.accountId, q);
    return {
      data: page.rows.map((r) => toPublicExpense(r, { encryptionTier: tier, includeItems: false })),
      next_cursor: page.nextCursor,
      has_more: page.hasMore,
    };
  }

  @Get(':id')
  @RequireScopes('expenses:read')
  async get(@Req() req: PublicApiRequest, @Param('id') id: string): Promise<PublicExpense> {
    const row = await getPublicExpense(this.prisma, req.accountId, id);
    return toPublicExpense(row, { encryptionTier: req.oauth.encryptionTier, includeItems: true });
  }
}
