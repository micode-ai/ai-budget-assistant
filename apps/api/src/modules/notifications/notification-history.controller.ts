import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../common/types';
import { NotificationHistoryService } from './notification-history.service';

/**
 * The caller's own notifications, across accounts: scoped by the JWT user, not `X-Account-Id`, so
 * no viewer block — marking your own entry read changes no account data.
 */
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationHistoryController {
  constructor(private readonly history: NotificationHistoryService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.history.list(req.user.id);
  }

  @Post('read-all')
  markAllRead(@Req() req: AuthenticatedRequest) {
    return this.history.markAllRead(req.user.id);
  }

  @Post(':id/read')
  markRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.history.markRead(req.user.id, id);
  }
}
