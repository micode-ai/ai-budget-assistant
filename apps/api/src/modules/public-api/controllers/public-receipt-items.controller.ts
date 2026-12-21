import { Controller, Get, Query, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ApiOAuth2, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../../database/prisma.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { PriceHistoryService } from '../../price-history/price-history.service';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import { ApiAccountHeader, ApiPublicErrors } from '../docs/public-api-docs.decorators';
import { PUBLIC_EXPENSES_DEFAULT_LIMIT } from '../dto/public-expense.dto';
import {
  GetPublicProductPriceHistoryQueryDto,
  ListPublicProductsQueryDto,
  ListPublicProjectsQueryDto,
  PublicProductList,
  PublicProductPriceHistory,
  PublicProjectList,
  PublicReceiptItemSearch,
  PublicTagList,
  SearchPublicReceiptItemsQueryDto,
} from '../dto/public-extended.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import type { PublicApiRequest } from '../public-api.types';
import {
  readProductList,
  readProductPriceHistory,
  readProjectList,
  readTagList,
  searchReceiptItems,
} from '../public-read-extended.views';

/**
 * Expense-side extras under `expenses:read` (ABA-991): `GET /public/v1/receipt-items`,
 * `/products`, `/products/price-history`, `/tags`, `/projects`. Each answers through the same view as
 * its MCP tool (`public-read-extended.views.ts`), so both surfaces return the same JSON; the receipt-line
 * and price routes refuse a tier-1 account (`403 account_encrypted`), tags and projects null their names.
 */
@ApiAccountHeader()
@Controller('public/v1')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicReceiptItemsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly priceHistory: PriceHistoryService,
  ) {}

  @Get('receipt-items')
  @ApiTags('Receipt items')
  @RequireScopes('expenses:read')
  @ApiOperation({ operationId: 'searchReceiptItems' })
  @ApiOAuth2(['expenses:read'], 'oauth2')
  @ApiOkResponse({ type: PublicReceiptItemSearch, description: '' })
  @ApiPublicErrors()
  async searchItems(@Req() req: PublicApiRequest, @Query() q: SearchPublicReceiptItemsQueryDto): Promise<PublicReceiptItemSearch> {
    return searchReceiptItems(this.prisma, req.accountId, req.oauth.encryptionTier, {
      search: q.search,
      date_from: q.date_from,
      date_to: q.date_to,
      limit: q.limit ?? PUBLIC_EXPENSES_DEFAULT_LIMIT,
      cursor: q.cursor,
    });
  }

  /** Declared before any parameterised `products/...` route. */
  @Get('products/price-history')
  @ApiTags('Receipt items')
  @RequireScopes('expenses:read')
  @ApiOperation({ operationId: 'getProductPriceHistory' })
  @ApiOAuth2(['expenses:read'], 'oauth2')
  @ApiOkResponse({ type: PublicProductPriceHistory, description: '' })
  @ApiPublicErrors()
  async priceHistoryOf(@Req() req: PublicApiRequest, @Query() q: GetPublicProductPriceHistoryQueryDto): Promise<PublicProductPriceHistory> {
    return readProductPriceHistory(this.priceHistory, req.accountId, req.oauth.encryptionTier, q.product);
  }

  @Get('products')
  @ApiTags('Receipt items')
  @RequireScopes('expenses:read')
  @ApiOperation({ operationId: 'listProducts' })
  @ApiOAuth2(['expenses:read'], 'oauth2')
  @ApiOkResponse({ type: PublicProductList, description: '' })
  @ApiPublicErrors()
  async products(@Req() req: PublicApiRequest, @Query() q: ListPublicProductsQueryDto): Promise<PublicProductList> {
    return readProductList(this.priceHistory, req.accountId, req.oauth.encryptionTier, q.search);
  }

  @Get('tags')
  @ApiTags('Tags and projects')
  @RequireScopes('expenses:read')
  @ApiOperation({ operationId: 'listTags' })
  @ApiOAuth2(['expenses:read'], 'oauth2')
  @ApiOkResponse({ type: PublicTagList, description: '' })
  @ApiPublicErrors()
  async tags(@Req() req: PublicApiRequest): Promise<PublicTagList> {
    return readTagList(this.prisma, req.accountId, req.oauth.encryptionTier);
  }

  @Get('projects')
  @ApiTags('Tags and projects')
  @RequireScopes('expenses:read')
  @ApiOperation({ operationId: 'listProjects' })
  @ApiOAuth2(['expenses:read'], 'oauth2')
  @ApiOkResponse({ type: PublicProjectList, description: '' })
  @ApiPublicErrors()
  async projects(@Req() req: PublicApiRequest, @Query() q: ListPublicProjectsQueryDto): Promise<PublicProjectList> {
    return readProjectList(this.prisma, req.accountId, req.oauth.encryptionTier, q.include_archived ?? false);
  }
}
