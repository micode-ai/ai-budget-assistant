import { Controller, Get, Post, Delete, Body, Param, UseGuards, Req, HttpCode } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { WishlistService } from './wishlist.service';
import type { AuthenticatedRequest } from '../../common/types/index';
import { CreateWishlistItemApiDto } from './dto';

@Controller('wishlist')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class WishlistController {
  constructor(private readonly svc: WishlistService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.svc.findAll(req.accountId, req.user.id);
  }

  @Post()
  @UseGuards(new ViewerBlockGuard())
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateWishlistItemApiDto) {
    return this.svc.create(req.accountId, req.user.id, dto);
  }

  @Post(':id/buy')
  @UseGuards(new ViewerBlockGuard())
  buy(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.svc.buy(id, req.accountId, req.user.id);
  }

  @Post(':id/drop')
  @UseGuards(new ViewerBlockGuard())
  drop(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.svc.drop(id, req.accountId, req.user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(new ViewerBlockGuard())
  async remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    await this.svc.remove(id, req.accountId, req.user.id);
  }
}
