import { PrismaService } from '../../../database/prisma.service';
import { PublicConnectedAccountList } from '../dto/public-expense.dto';
import type { PublicApiRequest } from '../public-api.types';
export declare class PublicAccountsController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(req: PublicApiRequest): Promise<PublicConnectedAccountList>;
}
