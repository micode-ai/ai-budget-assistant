import { Controller, Get, Post, Delete, Param, Body, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { BackupsService } from './backups.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { RestoreBackupDto } from './dto';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';

@Controller('backups')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class BackupsController {
  constructor(private readonly backupsService: BackupsService) {}

  @Post('export')
  async exportBackup(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const { jsonStr, fileName, backupId } = await this.backupsService.exportBackup(req.accountId, req.user.id);
    // Stream the pre-serialized JSON straight to the body (no Nest
    // re-serialization). The filename travels in a header the client reads.
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Backup-Filename', fileName);
    res.setHeader('X-Backup-Id', backupId);
    res.send(jsonStr);
  }

  // Restore writes (and with overwrite, rewrites) account data, so a viewer must not reach it.
  @Post('restore')
  @UseGuards(new ViewerBlockGuard())
  async restoreBackup(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RestoreBackupDto,
  ) {
    return this.backupsService.restoreBackup(req.accountId, req.user.id, dto);
  }

  @Get('status')
  async getStatus(@Req() req: AuthenticatedRequest) {
    return this.backupsService.getStatus(req.accountId, req.user.id);
  }

  // No ViewerBlockGuard: a viewer may export, so may take back the record of a cancelled one.
  @Delete('history/:id')
  async discardRecord(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.backupsService.discardRecord(req.accountId, req.user.id, id);
  }

  @Get('history')
  async getHistory(@Req() req: AuthenticatedRequest) {
    return this.backupsService.getHistory(req.accountId, req.user.id);
  }
}
