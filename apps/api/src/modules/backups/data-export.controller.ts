import { Controller, Get, Logger, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedRequest } from '../../common/types';
import { DataExportService } from './data-export.service';
import { DataExportQueryDto } from './dto';

/**
 * "Take everything with you". User-level on purpose — no `AccountContextGuard`: the accounts come
 * from the caller's own memberships, never from a header or a parameter.
 */
@Controller('users/me/export')
@UseGuards(JwtAuthGuard)
export class DataExportController {
  private readonly logger = new Logger(DataExportController.name);

  constructor(private readonly dataExport: DataExportService) {}

  @Get()
  async export(@Req() req: AuthenticatedRequest, @Query() query: DataExportQueryDto, @Res() res: Response) {
    const plan = await this.dataExport.prepare(req.user.id);
    res.status(200);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="ai-budget-export_${new Date().toISOString().slice(0, 10)}.zip"`);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Cache-Control', 'no-store');
    try {
      await this.dataExport.stream(plan, query.includeReceipts === 'true', res);
      res.end();
    } catch (e) {
      // Headers are already out: kill the connection so a truncated archive never looks complete.
      this.logger.warn(`Data export aborted: ${e instanceof Error ? e.message : String(e)}`);
      res.destroy();
    }
  }
}
