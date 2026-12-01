import type { LeafletBudget, LeafletPageResult, LeafletResult } from '@budget/shared-types';
import { AuthenticatedRequest } from '../../common/types';
import { LeafletsService } from './leaflets.service';
import { LeafletBudgetService } from './leaflet-budget.service';
export declare class LeafletsController {
    private readonly service;
    private readonly budgetService;
    constructor(service: LeafletsService, budgetService: LeafletBudgetService);
    create(req: AuthenticatedRequest, body: unknown): Promise<{
        id: string;
    }>;
    budget(req: AuthenticatedRequest): Promise<LeafletBudget>;
    markPushOpened(req: AuthenticatedRequest, body: unknown): Promise<void>;
    markAdded(req: AuthenticatedRequest, itemId: string): Promise<void>;
    findActive(req: AuthenticatedRequest): Promise<LeafletResult[]>;
    findOne(req: AuthenticatedRequest, id: string): Promise<LeafletResult>;
    readPage(req: AuthenticatedRequest, id: string, body: unknown): Promise<LeafletPageResult>;
    uploadPdf(req: AuthenticatedRequest, id: string, body: unknown): Promise<{
        id: string;
    }>;
}
