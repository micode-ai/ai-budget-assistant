import { Controller, Delete, Get, NotFoundException, Param, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../common/types';
import { ChartDigestService } from './chart-digest.service';

/** User-level (JwtAuthGuard only): schedules belong to the user, not to the X-Account-Id header account. */
@Controller('users/me/chart-digests')
@UseGuards(JwtAuthGuard)
export class ChartDigestController {
  constructor(private readonly service: ChartDigestService) {}

  @Get()
  async list(@Req() req: AuthenticatedRequest) {
    const rows = await this.service.list(req.user.id);
    return rows.map(({ id, channel, chartType, period, cadence, day, hour, lastSentAt }) => ({
      id, channel, chartType, period, cadence, day, hour, lastSentAt,
    }));
  }

  @Delete(':id')
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    if (!(await this.service.remove(req.user.id, id))) throw new NotFoundException();
    return { success: true };
  }
}
