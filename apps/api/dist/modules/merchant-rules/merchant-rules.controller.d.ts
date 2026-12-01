import { MerchantRulesService } from './merchant-rules.service';
import { ReapplyMerchantRuleDto } from './dto';
export declare class MerchantRulesController {
    private readonly merchantRules;
    constructor(merchantRules: MerchantRulesService);
    listRules(req: any): Promise<import("./dto").MerchantCategoryRuleResponse[]>;
    deleteRule(req: any, id: string): Promise<void>;
    previewReapply(req: any, id: string): Promise<import("@budget/shared-types").MerchantRuleReapplyPreview>;
    reapply(req: any, id: string, dto: ReapplyMerchantRuleDto): Promise<{
        updated: number;
    }>;
}
