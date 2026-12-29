import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { AuthenticatedRequest } from '../../common/types';
import { ShoppingListService } from './shopping-list.service';
import { ShoppingListTemplateService } from './shopping-list-template.service';
import { ShoppingListPhotoService } from './shopping-list-photo.service';
import { toItemPhoto } from './shopping-list-photo.util';
import {
  CreateListDto,
  UpdateListDto,
  CreateItemDto,
  UpdateItemDto,
  CreateTemplateDto,
  UpdateTemplateDto,
  ApplyTemplateDto,
  PriceHintQueryDto,
  UploadItemPhotoDto,
} from './dto';

@Controller('shopping-list')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class ShoppingListController {
  constructor(
    private readonly service: ShoppingListService,
    private readonly templates: ShoppingListTemplateService,
    private readonly photos: ShoppingListPhotoService,
  ) {}

  // GET /shopping-list
  @Get()
  getLists(@Req() req: AuthenticatedRequest) {
    return this.service.getLists(req.accountId, req.user.id);
  }

  // POST /shopping-list
  @Post()
  createList(@Req() req: AuthenticatedRequest, @Body() dto: CreateListDto) {
    return this.service.createList(req.accountId, req.user.id, dto);
  }

  // GET /shopping-list/suggestions — declared before dynamic :id GET routes (ABA-166 route-order pattern)
  @Get('suggestions')
  getSuggestions(@Req() req: AuthenticatedRequest) {
    return this.service.getRestockSuggestions(req.accountId);
  }

  // GET /shopping-list/deals — free, declared before dynamic :id GET routes (ABA-166 route-order pattern)
  @Get('deals')
  getDeals(@Req() req: AuthenticatedRequest) {
    return this.service.getDeals(req.accountId);
  }

  // GET /shopping-list/price-hint?name= — last receipt price for the price-field
  // prefill; declared before dynamic :id GET routes (ABA-166 route-order pattern)
  @Get('price-hint')
  getPriceHint(@Req() req: AuthenticatedRequest, @Query() query: PriceHintQueryDto) {
    return this.service.getPriceHint(req.accountId, query.name);
  }

  // --- "my weekly staples" templates — declared before dynamic :id, same
  // ABA-166 route-order convention as `suggestions`/`deals` above. Guard
  // split mirrors createList/updateList (ungated) vs deleteList
  // (ViewerBlockGuard) exactly — see docs/contracts/shopping-list-templates.md ---

  // GET /shopping-list/templates
  @Get('templates')
  getTemplates(@Req() req: AuthenticatedRequest) {
    return this.templates.list(req.accountId);
  }

  // POST /shopping-list/templates
  @Post('templates')
  createTemplate(@Req() req: AuthenticatedRequest, @Body() dto: CreateTemplateDto) {
    return this.templates.create(req.accountId, req.user.id, dto);
  }

  // POST /shopping-list/templates/:templateId/apply
  @Post('templates/:templateId/apply')
  applyTemplate(
    @Req() req: AuthenticatedRequest,
    @Param('templateId') templateId: string,
    @Body() dto: ApplyTemplateDto,
  ) {
    return this.templates.apply(req.accountId, req.user.id, templateId, dto.listId);
  }

  // PATCH /shopping-list/templates/:templateId
  @Patch('templates/:templateId')
  renameTemplate(
    @Req() req: AuthenticatedRequest,
    @Param('templateId') templateId: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templates.rename(req.accountId, templateId, dto);
  }

  // DELETE /shopping-list/templates/:templateId
  @Delete('templates/:templateId')
  @UseGuards(new ViewerBlockGuard())
  deleteTemplate(@Req() req: AuthenticatedRequest, @Param('templateId') templateId: string) {
    return this.templates.remove(req.accountId, templateId);
  }

  // --- item routes declared before dynamic :id so /items/:itemId never resolves as :id ---

  // PATCH /shopping-list/items/:itemId
  @Patch('items/:itemId')
  updateItem(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string, @Body() dto: UpdateItemDto) {
    return this.service.updateItem(req.accountId, itemId, dto);
  }

  // DELETE /shopping-list/items/:itemId
  @Delete('items/:itemId')
  deleteItem(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string) {
    return this.service.deleteItem(req.accountId, itemId);
  }

  // One photo per item; item writes are open to every member, so these are too.
  // POST /shopping-list/items/:itemId/photo
  @Post('items/:itemId/photo')
  setItemPhoto(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string, @Body() dto: UploadItemPhotoDto) {
    return this.photos.set(req.accountId, itemId, dto.photoKey, toItemPhoto(Buffer.from(dto.imageBase64, 'base64')));
  }

  // GET /shopping-list/items/:itemId/photo
  @Get('items/:itemId/photo')
  getItemPhoto(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string) {
    return this.photos.get(req.accountId, itemId);
  }

  // DELETE /shopping-list/items/:itemId/photo
  @Delete('items/:itemId/photo')
  removeItemPhoto(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string) {
    return this.photos.remove(req.accountId, itemId);
  }

  // POST /shopping-list/:id/items
  @Post(':id/items')
  addItem(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: CreateItemDto) {
    return this.service.addItem(req.accountId, req.user.id, id, dto);
  }

  // POST /shopping-list/:id/clear-checked
  @Post(':id/clear-checked')
  clearChecked(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.clearChecked(req.accountId, id);
  }

  // POST /shopping-list/:id/guest-link (shopping-list-guest-share-link)
  @Post(':id/guest-link')
  @UseGuards(new ViewerBlockGuard())
  createGuestLink(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.createGuestLink(req.accountId, id);
  }

  // DELETE /shopping-list/:id/guest-link (shopping-list-guest-share-link)
  @Delete(':id/guest-link')
  @UseGuards(new ViewerBlockGuard())
  revokeGuestLink(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.revokeGuestLink(req.accountId, id);
  }

  // PATCH /shopping-list/:id
  @Patch(':id')
  updateList(@Req() req: AuthenticatedRequest, @Param('id') id: string, @Body() dto: UpdateListDto) {
    return this.service.updateList(req.accountId, id, dto);
  }

  // DELETE /shopping-list/:id
  @Delete(':id')
  @UseGuards(new ViewerBlockGuard())
  deleteList(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.deleteList(req.accountId, id);
  }
}
