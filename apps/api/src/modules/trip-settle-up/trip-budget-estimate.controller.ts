import { BadRequestException, Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TripSettleUpService } from './trip-settle-up.service';
import type { AuthenticatedRequest } from '../../common/types';

function intParam(v: string | undefined, name: string, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new BadRequestException(`${name} must be an integer between 1 and ${max}`);
  }
  return n;
}

// User-scoped (no AccountContextGuard): the base trips are every ended trip the caller is a member of.
@Controller('trip-budget-estimate')
@UseGuards(JwtAuthGuard)
export class TripBudgetEstimateController {
  constructor(private readonly service: TripSettleUpService) {}

  @Get()
  get(
    @Req() req: AuthenticatedRequest,
    @Query('days') days?: string,
    @Query('travellers') travellers?: string,
    @Query('accountIds') accountIds?: string,
  ) {
    const ids = accountIds
      ? accountIds.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20)
      : undefined;
    return this.service.getBudgetEstimate(
      req.user.id,
      intParam(days, 'days', 365),
      intParam(travellers, 'travellers', 50),
      ids,
    );
  }
}
