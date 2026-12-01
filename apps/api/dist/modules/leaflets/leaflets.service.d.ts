import type { CreateLeafletRequest, LeafletPageRequest, LeafletPageResult, LeafletPdfRequest, LeafletResult } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { PriceHistoryService } from '../price-history/price-history.service';
import { ReceiptPdfService } from '../ai/services/receipt-pdf.service';
import { LeafletBudgetService } from './leaflet-budget.service';
import { LeafletReaderService } from './leaflet-reader.service';
import { CommunityPromoService } from './community-promo.service';
import { type BasketProduct } from './leaflet-basket.util';
import { type BasketRow } from './leaflet-basket.loader';
export declare const LEAFLET_PAGE_CAP = 10;
export declare const LEAFLET_PDF_MAX_BYTES: number;
export declare const PERSONAL_STALE_READ_MS: number;
interface ReadContext {
    basket: BasketProduct[];
    rows: BasketRow[];
    currency: string;
}
export declare class LeafletsService {
    private readonly prisma;
    private readonly budget;
    private readonly reader;
    private readonly priceHistory;
    private readonly pdf;
    private readonly promos;
    private readonly logger;
    private readonly activeReads;
    constructor(prisma: PrismaService, budget: LeafletBudgetService, reader: LeafletReaderService, priceHistory: PriceHistoryService, pdf: ReceiptPdfService, promos: CommunityPromoService);
    create(accountId: string, userId: string, dto: CreateLeafletRequest): Promise<{
        id: string;
    }>;
    readPage(accountId: string, userId: string, leafletId: string, dto: LeafletPageRequest, isAdmin: boolean): Promise<LeafletPageResult>;
    startPdf(accountId: string, userId: string, leafletId: string, dto: LeafletPdfRequest, isAdmin: boolean): Promise<{
        id: string;
    }>;
    readPdf(accountId: string, userId: string, leafletId: string, buf: Buffer, isAdmin: boolean, preloaded?: ReadContext): Promise<void>;
    findOne(accountId: string, leafletId: string): Promise<LeafletResult>;
    findActive(accountId: string): Promise<LeafletResult[]>;
    markAdded(accountId: string, itemId: string): Promise<void>;
    markPushOpened(userId: string, pushKey: string): Promise<void>;
    private findOwned;
    private expireStaleRead;
    private countDropped;
    private loadContext;
    private processPage;
    private toMatch;
    private toResult;
}
export {};
