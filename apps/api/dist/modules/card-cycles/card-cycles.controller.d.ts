import { AuthenticatedRequest } from '../../common/types';
import { CardCyclesService } from './card-cycles.service';
import { UpsertCardCycleDto } from './dto';
export declare class CardCyclesController {
    private readonly service;
    constructor(service: CardCyclesService);
    list(req: AuthenticatedRequest): Promise<import("./card-cycles.service").CardCycleSummary[]>;
    upsert(req: AuthenticatedRequest, dto: UpsertCardCycleDto): Promise<import("./card-cycles.service").CardCycleSummary>;
    remove(req: AuthenticatedRequest): Promise<{
        success: true;
    }>;
}
