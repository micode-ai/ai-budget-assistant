import { ConfigService } from '@nestjs/config';
import type { AdminLeafletDetail, AdminLeafletItem, AdminLeafletPublishResult, AdminLeafletStats, AdminLeafletSummary, UpdateAdminLeafletItemRequest, UpdateAdminLeafletRequest } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { ReceiptPdfService } from '../ai/services/receipt-pdf.service';
import { CommunityPromoService } from './community-promo.service';
import { LeafletReaderService } from './leaflet-reader.service';
export declare const LEAFLET_ADMIN_MAX_PAGES = 60;
export declare const LEAFLET_ADMIN_MAX_MB = 50;
export declare const STALE_READ_MS: number;
export interface AdminLeafletFile {
    buffer: Buffer;
    mimetype: string;
    size: number;
}
export type AdminLeafletSource = {
    kind: 'images';
    files: AdminLeafletFile[];
} | {
    kind: 'pdf';
    buffer: Buffer;
};
export declare class LeafletsAdminService {
    private readonly prisma;
    private readonly config;
    private readonly reader;
    private readonly pdf;
    private readonly promos;
    private readonly logger;
    private readonly activeReads;
    constructor(prisma: PrismaService, config: ConfigService, reader: LeafletReaderService, pdf: ReceiptPdfService, promos: CommunityPromoService);
    upload(adminUserId: string, files: AdminLeafletFile[]): Promise<{
        id: string;
    }>;
    readAll(leafletId: string, source: AdminLeafletSource, currency: string): Promise<void>;
    private readImages;
    private readPdf;
    private addDropped;
    list(): Promise<AdminLeafletSummary[]>;
    findOne(id: string): Promise<AdminLeafletDetail>;
    updateLeaflet(id: string, dto: UpdateAdminLeafletRequest): Promise<AdminLeafletDetail>;
    updateItem(id: string, itemId: string, dto: UpdateAdminLeafletItemRequest): Promise<AdminLeafletItem>;
    deleteItem(id: string, itemId: string): Promise<void>;
    recipients(id: string, now?: Date): Promise<{
        users: number;
    }>;
    publish(id: string, adminUserId: string, now?: Date): Promise<AdminLeafletPublishResult>;
    unpublish(id: string, now?: Date): Promise<AdminLeafletDetail>;
    stats(days: number, now?: Date): Promise<AdminLeafletStats>;
    private intEnv;
    private invalid;
    private toSource;
    private readOne;
    private findAdmin;
    private expireStaleRead;
    private findItem;
    private assertEditable;
    private internalIds;
    private toSummary;
    private toItem;
}
