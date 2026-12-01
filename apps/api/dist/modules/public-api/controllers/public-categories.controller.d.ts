import { PrismaService } from '../../../database/prisma.service';
import { ListPublicCategoriesQueryDto, PublicCategoryList } from '../dto/public-expense.dto';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicCategoriesController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(req: PublicApiRequest, q: ListPublicCategoriesQueryDto): Promise<PublicCategoryList>;
}
