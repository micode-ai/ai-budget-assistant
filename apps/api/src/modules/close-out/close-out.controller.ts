import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { CloseOutChecklist } from '@budget/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { CloseOutService } from './close-out.service';

@Controller('close-out')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class CloseOutController {
  constructor(private readonly service: CloseOutService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest): Promise<CloseOutChecklist> {
    return this.service.getChecklist(req.accountId);
  }
}
