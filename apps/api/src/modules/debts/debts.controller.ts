import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { UpdateDebtFollowUpDto } from './dto';
import { DebtsService } from './debts.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';

@Controller('debts')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class DebtsController {
  constructor(private readonly debtsService: DebtsService) {}

  @Get('summary')
  async getSummary(@Req() req: AuthenticatedRequest) {
    return this.debtsService.getDebtSummary(req.accountId, req.user.currencyCode);
  }

  @Get('follow-ups')
  async getFollowUps(@Req() req: AuthenticatedRequest) {
    return this.debtsService.getFollowUps(req.accountId);
  }

  @Put(':debtId/follow-up')
  @UseGuards(new ViewerBlockGuard())
  async setFollowUp(
    @Req() req: AuthenticatedRequest,
    @Param('debtId') debtId: string,
    @Body() dto: UpdateDebtFollowUpDto,
  ) {
    return this.debtsService.setFollowUp(req.accountId, debtId, dto);
  }
}
