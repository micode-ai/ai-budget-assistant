import type { PrismaService } from '../../database/prisma.service';
import type { PriceHistoryService } from '../price-history/price-history.service';
import { type BasketProduct } from './leaflet-basket.util';
export type BasketRow = {
    resolvedName: string;
    date: Date;
    unitPrice: number;
    currency: string;
};
export declare function loadUsualBasket(prisma: PrismaService, priceHistory: PriceHistoryService, accountId: string, now: Date): Promise<{
    basket: BasketProduct[];
    rows: BasketRow[];
}>;
