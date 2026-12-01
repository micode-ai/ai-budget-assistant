import { PrismaService } from '../../../database/prisma.service';
import { PublicAccount } from '../dto/public-expense.dto';
import type { PublicApiRequest } from '../public-api.types';
export declare function encryptionLabel(tier: number): PublicAccount['encryption'];
export declare class PublicAccountController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    get(req: PublicApiRequest): Promise<PublicAccount>;
}
