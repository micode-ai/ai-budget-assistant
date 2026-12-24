import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';
import { CreateInsuranceClaimDto, UpdateInsuranceClaimDto } from './dto';
import { PolicyRecordsService } from './policy-records.service';

@Controller('user-subscriptions/:id')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class PolicyRecordsController {
  constructor(private readonly service: PolicyRecordsService) {}

  @Get('record')
  record(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.record(req.accountId, id, req.user.currencyCode || 'USD');
  }

  @Post('documents')
  @UseGuards(new ViewerBlockGuard())
  addDocument(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { name?: string; mimeType?: string; dataBase64?: string },
  ) {
    const { name, mimeType, dataBase64 } = body ?? {};
    return this.service.addDocument(req.accountId, id, { name, mimeType, dataBase64 });
  }

  @Get('documents/:docId')
  getDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.service.getDocument(req.accountId, id, docId);
  }

  @Delete('documents/:docId')
  @UseGuards(new ViewerBlockGuard())
  removeDocument(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('docId') docId: string) {
    return this.service.removeDocument(req.accountId, id, docId);
  }

  @Post('claims')
  @UseGuards(new ViewerBlockGuard())
  addClaim(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: CreateInsuranceClaimDto) {
    return this.service.addClaim(req.accountId, id, dto);
  }

  @Patch('claims/:claimId')
  @UseGuards(new ViewerBlockGuard())
  updateClaim(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('claimId') claimId: string,
    @Body() dto: UpdateInsuranceClaimDto,
  ) {
    return this.service.updateClaim(req.accountId, id, claimId, dto);
  }

  @Delete('claims/:claimId')
  @UseGuards(new ViewerBlockGuard())
  removeClaim(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Param('claimId') claimId: string) {
    return this.service.removeClaim(req.accountId, id, claimId);
  }
}
