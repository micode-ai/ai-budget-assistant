import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { CloseOutChecklist } from '@budget/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { CloseOutService } from './close-out.service';
import { KeepDuplicatesDto } from './dto';

@Controller('close-out')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class CloseOutController {
  constructor(private readonly service: CloseOutService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest): Promise<CloseOutChecklist> {
    return this.service.getChecklist(req.accountId, req.user.currencyCode || 'USD');
  }

  @Post('keep-duplicates')
  @HttpCode(204)
  @UseGuards(new ViewerBlockGuard())
  keepDuplicates(@Req() req: AuthenticatedRequest, @Body() dto: KeepDuplicatesDto): Promise<void> {
    return this.service.keepDuplicates(req.accountId, dto.expenseIds);
  }
}
