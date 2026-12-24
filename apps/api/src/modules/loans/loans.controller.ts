import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { LoansService } from './loans.service';
import { CreateLoanDto, OverpaymentCandidatesQueryDto, UpdateLoanDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';

@Controller('loans')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class LoansController {
  constructor(private readonly service: LoansService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.service.findAll(req.accountId);
  }

  @Get(':id/overpayment-candidates')
  overpaymentCandidates(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query() query: OverpaymentCandidatesQueryDto,
  ) {
    return this.service.overpaymentCandidates(req.accountId, req.user.id, id, query);
  }

  @Post()
  @UseGuards(new ViewerBlockGuard())
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateLoanDto) {
    return this.service.create(req.accountId, dto);
  }

  @Patch(':id')
  @UseGuards(new ViewerBlockGuard())
  update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateLoanDto) {
    return this.service.update(req.accountId, id, dto);
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.remove(req.accountId, id);
  }
}
