import { Body, Controller, Delete, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { TransactionCommentsService } from './transaction-comments.service';
import { CreateTransactionCommentDto } from './dto';

// Viewers may comment (like voting on purchase requests), so POST is deliberately
// NOT behind ViewerBlockGuard.
@Controller('transaction-comments')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class TransactionCommentsController {
  constructor(private readonly service: TransactionCommentsService) {}

  // Declared before ':id' routes so 'counts' is never captured as an id.
  @Get('counts')
  counts(
    @Req() req: AuthenticatedRequest,
    @Query('entityType') entityType: string,
    @Query('ids') ids = '',
  ) {
    return this.service.counts(
      req.accountId,
      entityType,
      ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    );
  }

  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
  ) {
    return this.service.list(req.accountId, entityType, entityId);
  }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTransactionCommentDto) {
    return this.service.create(req.accountId, req.user.id, dto);
  }

  @Delete(':id')
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.remove(req.accountId, req.user.id, id);
  }
}
