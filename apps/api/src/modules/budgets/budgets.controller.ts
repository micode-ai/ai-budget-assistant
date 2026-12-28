import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  BadRequestException,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { BudgetsService } from './budgets.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';
import { CreateBudgetDto, UpdateBudgetDto, BudgetFiltersDto, SetPeriodLimitDto } from './dto';

@Controller('budgets')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Post()
  @UseGuards(new ViewerBlockGuard())
  async create(@Req() req: AuthenticatedRequest, @Body() dto: CreateBudgetDto) {
    return this.budgetsService.create(req.accountId, req.user.id, dto);
  }

  @Get()
  async findAll(@Req() req: AuthenticatedRequest, @Query() filters: BudgetFiltersDto) {
    return this.budgetsService.findAll(req.accountId, filters);
  }

  // Declared before `:id`, or `suggestions` is captured as an id.
  @Get('suggestions')
  async getSuggestions(@Req() req: AuthenticatedRequest) {
    return this.budgetsService.getSuggestions(req.accountId, req.user.currencyCode, req.monthAnchorDay);
  }

  @Get(':id')
  async findOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.budgetsService.findOne(req.accountId, id);
  }

  @Get(':id/history')
  async getHistory(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query('periods') periods?: string,
  ) {
    return this.budgetsService.getHistory(
      req.accountId,
      id,
      periods ? parseInt(periods, 10) : 6,
      req.monthAnchorDay,
    );
  }

  @Get(':id/progress')
  async getProgress(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.budgetsService.getProgress(req.accountId, id, req.monthAnchorDay);
  }

  @Patch(':id')
  @UseGuards(new ViewerBlockGuard())
  async update(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgetsService.update(req.accountId, id, dto);
  }

  @Put(':id/period-limits/:periodStart')
  @UseGuards(new ViewerBlockGuard())
  async setPeriodLimit(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('periodStart') periodStart: string,
    @Body() dto: SetPeriodLimitDto,
  ) {
    return this.budgetsService.setPeriodLimit(
      req.accountId,
      id,
      assertDateKey(periodStart),
      dto,
      req.monthAnchorDay,
    );
  }

  @Delete(':id/period-limits/:periodStart')
  @UseGuards(new ViewerBlockGuard())
  async removePeriodLimit(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('periodStart') periodStart: string,
  ) {
    return this.budgetsService.removePeriodLimit(
      req.accountId,
      id,
      assertDateKey(periodStart),
      req.monthAnchorDay,
    );
  }

  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.budgetsService.remove(req.accountId, id);
  }
}

function assertDateKey(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('periodStart must be YYYY-MM-DD');
  }
  return value;
}
