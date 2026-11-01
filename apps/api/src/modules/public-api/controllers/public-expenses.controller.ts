import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../../../database/prisma.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { PublicWrite } from '../decorators/public-write.decorator';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import {
  ListPublicExpensesQueryDto,
  PublicExpenseCreateDto,
  PublicExpenseUpdateDto,
  type PublicExpense,
  type PublicExpenseList,
} from '../dto/public-expense.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { toPublicExpense } from '../mappers/public-expense.mapper';
import { PublicApiError } from '../public-api-error';
import { PublicExpenseWriteAdapter, type PublicWriteContext } from '../public-expense-write.adapter';
import type { PublicApiRequest } from '../public-api.types';
import { getPublicExpense, listPublicExpenses } from '../public-expenses.query';

/**
 * `GET /public/v1/expenses`, `GET|PATCH|DELETE /public/v1/expenses/{id}`, `POST /public/v1/expenses`.
 * Writes go through `PublicExpenseWriteAdapter` → `ExpensesService`, and every write route carries
 * `@PublicWrite()` (encrypted account, viewer, archived trip).
 *
 * Route order matters for later tasks: a literal sub-path (`/expenses/changes`) must be declared
 * BEFORE `@Get(':id')` in this class, or `:id` captures it.
 */
@Controller('public/v1/expenses')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicExpensesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly writer: PublicExpenseWriteAdapter,
  ) {}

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
    return this.detail(req, id);
  }

  /**
   * `201` with the new expense, or `200` with the expense this app already created under the same
   * `Idempotency-Key` (the repeat's body is ignored). `@Res()` because the status depends on the
   * outcome: with `passthrough` Nest re-applies the route's default 201 when it sends the body.
   */
  @Post()
  @RequireScopes('expenses:write')
  @PublicWrite()
  async create(
    @Req() req: PublicApiRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: PublicExpenseCreateDto,
    @Res() res: Response,
  ): Promise<void> {
    const { id, isNew } = await this.writer.create(writeContext(req), idempotencyKey, body);
    res.status(isNew ? 201 : 200).json(await this.detail(req, id));
  }

  @Patch(':id')
  @RequireScopes('expenses:write')
  @PublicWrite()
  async update(@Req() req: PublicApiRequest, @Param('id') id: string, @Body() body: PublicExpenseUpdateDto): Promise<PublicExpense> {
    const { id: serverId } = await this.writer.update(writeContext(req), id, body);
    return this.detail(req, serverId);
  }

  /** Soft delete, as in the app. */
  @Delete(':id')
  @HttpCode(204)
  @RequireScopes('expenses:write')
  @PublicWrite()
  async remove(@Req() req: PublicApiRequest, @Param('id') id: string): Promise<void> {
    await this.writer.remove(writeContext(req), id);
  }

  /** The detail shape (with items), re-read so a write answers exactly what a GET would. */
  private async detail(req: PublicApiRequest, id: string): Promise<PublicExpense> {
    const row = await getPublicExpense(this.prisma, req.accountId, id);
    return toPublicExpense(row, { encryptionTier: req.oauth.encryptionTier, includeItems: true });
  }
}

function writeContext(req: PublicApiRequest): PublicWriteContext {
  return { accountId: req.accountId, userId: req.user.id, clientDbId: req.oauth.clientDbId };
}
