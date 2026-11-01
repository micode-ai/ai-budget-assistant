import { Controller, Get, Req, UseFilters, UseGuards } from '@nestjs/common';
import { CategoriesService } from '../../categories/categories.service';
import { PublicApiEnabledGuard } from '../../oauth/guards/public-api-enabled.guard';
import { RequireScopes } from '../decorators/require-scopes.decorator';
import type { PublicCategoryList } from '../dto/public-expense.dto';
import { PublicApiExceptionFilter } from '../filters/public-api-exception.filter';
import { PublicApiAuthGuard } from '../guards/public-api-auth.guard';
import { CATEGORY_TIER1_ENCRYPTED_FIELDS } from '../public-encryption-fields';
import type { PublicApiRequest } from '../public-api.types';

/**
 * `GET /public/v1/categories` — the account's live EXPENSE categories (system + the account's own,
 * exactly what the app shows), via `CategoriesService.findAll`. Income categories are not part of
 * the phase 1 surface.
 */
@Controller('public/v1/categories')
@UseGuards(PublicApiEnabledGuard, PublicApiAuthGuard)
@UseFilters(PublicApiExceptionFilter)
export class PublicCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @RequireScopes('categories:read')
  async list(@Req() req: PublicApiRequest): Promise<PublicCategoryList> {
    const rows = await this.categories.findAll(req.accountId);
    // Tier 1: category names are end-to-end encrypted in the app (Ruling 15).
    const encrypted = req.oauth.encryptionTier >= 1;
    return {
      data: rows
        .filter((c) => c.type === 'expense' && !c.isDeleted)
        .map((c) => ({
          id: c.id,
          name: encrypted ? null : c.name,
          parent_id: c.parentId ?? null,
          icon: c.icon ?? null,
          color: c.color ?? null,
          type: c.type,
          encrypted_fields: encrypted ? [...CATEGORY_TIER1_ENCRYPTED_FIELDS] : [],
        })),
    };
  }
}
