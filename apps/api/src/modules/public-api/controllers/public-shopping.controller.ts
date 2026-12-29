import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import {
  ApiHeader,
  ApiNoContentResponse,
  ApiOAuth2,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { PrismaService } from '../../../database/prisma.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { ShoppingListPhotoService } from '../../shopping-list/shopping-list-photo.service';
import { ShoppingListService } from '../../shopping-list/shopping-list.service';
import { PublicWrite } from '../decorators/public-write.decorator';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import { ApiAccountHeader, ApiPublicErrors } from '../docs/public-api-docs.decorators';
import {
  EX_SHOPPING_ITEM_ID,
  EX_SHOPPING_LIST_ID,
  ListPublicShoppingListsQueryDto,
  PublicShoppingItemUpdateDto,
  PublicShoppingItemUpdated,
  PublicShoppingItemsAddDto,
  PublicShoppingList,
  PublicShoppingListCreateDto,
  PublicShoppingListSummaryList,
} from '../dto/public-extended.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { PublicApiError } from '../public-api-error';
import type { PublicApiRequest } from '../public-api.types';
import { readShoppingList, readShoppingLists } from '../public-read-extended.views';
import { parseIdempotencyKey } from '../public-write.shared';
import {
  addPublicShoppingItems,
  createPublicShoppingList,
  isEmptyShoppingChange,
  removePublicShoppingItem,
  updatePublicShoppingItem,
} from '../public-shopping-write';

/**
 * Shopping lists (ABA-991): reads under `shopping:read`, item writes under `shopping:write` with
 * `@PublicWrite()` (tier 1 read-only, viewers and archived trips refused). Reads go through the views of
 * the MCP tools, writes through `public-shopping-write.ts`, which the MCP write tools share.
 *
 * Route order: `shopping-lists/default` is declared before `shopping-lists/:id`.
 */
@ApiAccountHeader()
@ApiTags('Shopping lists')
@Controller('public/v1')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicShoppingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shopping: ShoppingListService,
    private readonly photos: ShoppingListPhotoService,
  ) {}

  @Get('shopping-lists')
  @RequireScopes('shopping:read')
  @ApiOperation({ operationId: 'listShoppingLists' })
  @ApiOAuth2(['shopping:read'], 'oauth2')
  @ApiOkResponse({ type: PublicShoppingListSummaryList, description: '' })
  @ApiPublicErrors()
  async lists(@Req() req: PublicApiRequest, @Query() q: ListPublicShoppingListsQueryDto): Promise<PublicShoppingListSummaryList> {
    return readShoppingLists(this.prisma, req.accountId, q.include_archived ?? false);
  }

  @Get('shopping-lists/default')
  @RequireScopes('shopping:read')
  @ApiOperation({ operationId: 'getDefaultShoppingList' })
  @ApiOAuth2(['shopping:read'], 'oauth2')
  @ApiOkResponse({ type: PublicShoppingList, description: '' })
  @ApiPublicErrors()
  async defaultList(@Req() req: PublicApiRequest): Promise<PublicShoppingList> {
    return readShoppingList(this.prisma, req.accountId, undefined);
  }

  @Get('shopping-lists/:id')
  @RequireScopes('shopping:read')
  @ApiOperation({ operationId: 'getShoppingList' })
  @ApiOAuth2(['shopping:read'], 'oauth2')
  @ApiParam({ name: 'id', type: String, format: 'uuid', example: EX_SHOPPING_LIST_ID })
  @ApiOkResponse({ type: PublicShoppingList, description: '' })
  @ApiPublicErrors()
  async list(@Req() req: PublicApiRequest, @Param('id') id: string): Promise<PublicShoppingList> {
    return readShoppingList(this.prisma, req.accountId, id);
  }

  /** Creates an empty list. `200`: with an `Idempotency-Key` a retry answers the same list. */
  @Post('shopping-lists')
  @HttpCode(200)
  @RequireScopes('shopping:write')
  @PublicWrite()
  @ApiOperation({ operationId: 'createShoppingList' })
  @ApiOAuth2(['shopping:write'], 'oauth2')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    schema: { type: 'string', format: 'uuid', example: 'b7e3c1a9-4f2d-4e8b-9a6c-0d5f7e1b3a24' },
  })
  @ApiOkResponse({ type: PublicShoppingList, description: '' })
  @ApiPublicErrors()
  async create(
    @Req() req: PublicApiRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: PublicShoppingListCreateDto,
  ): Promise<PublicShoppingList> {
    const key = idempotencyKey === undefined || idempotencyKey === '' ? undefined : parseIdempotencyKey(idempotencyKey);
    return createPublicShoppingList(this.shopping, this.prisma, { accountId: req.accountId, userId: req.user.id }, body.name, key);
  }

  /**
   * Adds items to `list_id`, else to the account's first active list (created if there is none).
   * Always `200` with the list written to. With an `Idempotency-Key` a retry adds nothing twice.
   */
  @Post('shopping-lists/items')
  @HttpCode(200)
  @RequireScopes('shopping:write')
  @PublicWrite()
  @ApiOperation({ operationId: 'addShoppingItems' })
  @ApiOAuth2(['shopping:write'], 'oauth2')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    schema: { type: 'string', format: 'uuid', example: 'b7e3c1a9-4f2d-4e8b-9a6c-0d5f7e1b3a24' },
  })
  @ApiOkResponse({ type: PublicShoppingList, description: '' })
  @ApiPublicErrors()
  async addItems(
    @Req() req: PublicApiRequest,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() body: PublicShoppingItemsAddDto,
  ): Promise<PublicShoppingList> {
    // Optional here (unlike the expense/income create): without it a retry adds the items again.
    const key = idempotencyKey === undefined || idempotencyKey === '' ? undefined : parseIdempotencyKey(idempotencyKey);
    const { list } = await addPublicShoppingItems(
      this.shopping,
      this.photos,
      this.prisma,
      { accountId: req.accountId, userId: req.user.id },
      body.list_id,
      key,
      body.items,
    );
    return list;
  }

  @Patch('shopping-list-items/:id')
  @RequireScopes('shopping:write')
  @PublicWrite()
  @ApiOperation({ operationId: 'updateShoppingItem' })
  @ApiOAuth2(['shopping:write'], 'oauth2')
  @ApiParam({ name: 'id', type: String, format: 'uuid', example: EX_SHOPPING_ITEM_ID })
  @ApiOkResponse({ type: PublicShoppingItemUpdated, description: '' })
  @ApiPublicErrors()
  async updateItem(
    @Req() req: PublicApiRequest,
    @Param('id') id: string,
    @Body() body: PublicShoppingItemUpdateDto,
  ): Promise<PublicShoppingItemUpdated> {
    if (isEmptyShoppingChange(body)) {
      throw new PublicApiError(400, 'validation_failed', 'Send at least one field to change.', { fields: { _: ['no field to change'] } });
    }
    return updatePublicShoppingItem(this.shopping, this.photos, req.accountId, id, body);
  }

  @Delete('shopping-list-items/:id')
  @HttpCode(204)
  @RequireScopes('shopping:write')
  @PublicWrite()
  @ApiOperation({ operationId: 'removeShoppingItem' })
  @ApiOAuth2(['shopping:write'], 'oauth2')
  @ApiParam({ name: 'id', type: String, format: 'uuid', example: EX_SHOPPING_ITEM_ID })
  @ApiNoContentResponse({ description: '' })
  @ApiPublicErrors()
  async removeItem(@Req() req: PublicApiRequest, @Param('id') id: string): Promise<void> {
    await removePublicShoppingItem(this.shopping, req.accountId, id);
  }
}
