import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Post,
  Req,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { AdhocChartService } from './adhoc/adhoc-chart.service';
import { normalizeSpec } from './adhoc/adhoc-spec.util';
import { AdhocChartSpecDto } from './dto/adhoc-chart.dto';

@Controller('charts')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class ChartsController {
  constructor(private readonly adhocCharts: AdhocChartService) {}

  /** Renders the chat chart card as a PNG. Read-only, so no ViewerBlockGuard. */
  @Post('adhoc/image')
  @HttpCode(200)
  async adhocImage(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AdhocChartSpecDto,
    @Res() res: Response,
  ): Promise<void> {
    const spec = normalizeSpec({ ...dto });
    if (!spec) throw new BadRequestException('Invalid chart spec');

    // Scope comes only from the guards, never from the body.
    const outcome = await this.adhocCharts.getPng(req.user.id, req.accountId, spec);

    if (!outcome.ok) {
      if ('needsClarification' in outcome) {
        throw new UnprocessableEntityException({
          refusal: 'needs_clarification',
          names: outcome.names,
        });
      }
      if (outcome.refusal === 'tier_required') {
        throw new ForbiddenException({
          message: 'This feature requires a pro subscription or higher',
          requiredTier: 'pro',
          code: 'TIER_REQUIRED',
        });
      }
      throw new UnprocessableEntityException({ refusal: outcome.refusal });
    }

    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
    res.send(outcome.png);
  }
}
