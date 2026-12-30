import { BadRequestException, Controller, Get, Post, Body, Query, UseGuards, Req } from '@nestjs/common';
import { SyncService, SyncResult } from './sync.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';
import type { SyncChange } from '@budget/shared-types';

@Controller('sync')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('push')
  @UseGuards(new ViewerBlockGuard())
  async pushChanges(@Req() req: AuthenticatedRequest, @Body() body: { changes: SyncChange[] }) {
    if (!Array.isArray(body?.changes)) throw new BadRequestException('changes must be an array');
    const results = await this.syncService.pushChanges(req.accountId, req.user.id, body.changes);

    return {
      results,
      serverTimestamp: new Date().toISOString(),
      summary: {
        success: results.filter((r: SyncResult) => r.status === 'success').length,
        conflicts: results.filter((r: SyncResult) => r.status === 'conflict').length,
        errors: results.filter((r: SyncResult) => r.status === 'error').length,
      },
    };
  }

  @Get('pull')
  async pullChanges(@Req() req: AuthenticatedRequest, @Query('since') since: string) {
    const sinceDate = since ? new Date(since) : new Date(0);
    // An unreadable date reached Prisma and failed there as a 500.
    if (Number.isNaN(sinceDate.getTime())) throw new BadRequestException('since must be an ISO date');
    return this.syncService.pullChanges(req.accountId, req.user.id, sinceDate);
  }
}
