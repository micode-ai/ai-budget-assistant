import { PrismaService } from '../../database/prisma.service';
export declare class WalletCurrencyService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    ensureCurrencies(accountId: string, userId: string | undefined, codes: string[]): Promise<void>;
    private resolveOwnerId;
}
