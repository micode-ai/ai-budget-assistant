import { GroupBudgetMirrorService } from './group-budget-mirror.service';
import { type GroupRequest } from './guards';
import { CreateGroupCashLinkDto, SetGroupBudgetMirrorDto } from './dto';
export declare class GroupBudgetMirrorController {
    private readonly mirror;
    constructor(mirror: GroupBudgetMirrorService);
    get(req: GroupRequest): Promise<import("@budget/shared-types").GroupBudgetMirrorView>;
    enable(req: GroupRequest, dto: SetGroupBudgetMirrorDto): Promise<import("@budget/shared-types").GroupBudgetMirrorView>;
    disable(req: GroupRequest): Promise<void>;
    links(req: GroupRequest): Promise<import("@budget/shared-types").GroupBudgetLinksView>;
    link(req: GroupRequest, dto: CreateGroupCashLinkDto): Promise<import("@budget/shared-types").GroupBudgetLinksView>;
    accept(req: GroupRequest, suggestionId: string): Promise<import("@budget/shared-types").GroupBudgetLinksView>;
    reject(req: GroupRequest, suggestionId: string): Promise<import("@budget/shared-types").GroupBudgetLinksView>;
    unlink(req: GroupRequest, linkId: string): Promise<import("@budget/shared-types").GroupBudgetLinksView>;
}
