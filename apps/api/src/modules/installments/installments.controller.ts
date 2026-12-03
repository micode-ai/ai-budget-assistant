import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InstallmentsService } from './installments.service';
import { CreateInstallmentPlanDto, PayInstallmentDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

@Controller('installments')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class InstallmentsController {
  constructor(private readonly service: InstallmentsService) {}

  @Post()
  @UseGuards(new ViewerBlockGuard())
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateInstallmentPlanDto) {
    return this.service.create(req.accountId, req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest, @Query('status') status?: string) {
    return this.service.findAll(req.accountId, status);
  }

  // Declared before ':id' so 'committed' is not captured as an id.
  @Get('committed')
  committed(@Req() req: AuthenticatedRequest, @Query('from') from: string, @Query('to') to: string) {
    if (!DATE_ONLY.test(from ?? '') || !DATE_ONLY.test(to ?? '')) {
      throw new BadRequestException('from and to must be YYYY-MM-DD');
    }
    return this.service.committedBetween(req.accountId, from, to);
  }

  @Get(':id')
  findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.findOne(req.accountId, id);
  }

  @Post(':id/payments/:paymentId/pay')
  @UseGuards(new ViewerBlockGuard())
  pay(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @Body() dto: PayInstallmentDto,
  ) {
    return this.service.markPaid(req.accountId, req.user.id, id, paymentId, dto);
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  @HttpCode(HttpStatus.NO_CONTENT)
  cancel(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.cancel(req.accountId, id);
  }
}
