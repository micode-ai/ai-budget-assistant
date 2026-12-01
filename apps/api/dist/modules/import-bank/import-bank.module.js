"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBankModule = void 0;
const common_1 = require("@nestjs/common");
const import_batches_module_1 = require("../import-batches/import-batches.module");
const anomaly_module_1 = require("../anomaly/anomaly.module");
const merchant_rules_module_1 = require("../merchant-rules/merchant-rules.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const group_budget_mirror_module_1 = require("../groups/group-budget-mirror.module");
const import_bank_controller_1 = require("./import-bank.controller");
const import_bank_service_1 = require("./import-bank.service");
const ai_preview_service_1 = require("./ai-preview.service");
const ai_pdf_service_1 = require("./ai-pdf.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
const mapping_service_1 = require("./mapping/mapping.service");
const signature_service_1 = require("./ai/signature.service");
const statement_ai_service_1 = require("./ai/statement-ai.service");
let ImportBankModule = class ImportBankModule {
};
exports.ImportBankModule = ImportBankModule;
exports.ImportBankModule = ImportBankModule = __decorate([
    (0, common_1.Module)({
        imports: [import_batches_module_1.ImportBatchesModule, anomaly_module_1.AnomalyModule, merchant_rules_module_1.MerchantRulesModule, subscriptions_module_1.SubscriptionsModule, group_budget_mirror_module_1.GroupBudgetMirrorModule],
        controllers: [import_bank_controller_1.ImportBankController],
        providers: [
            import_bank_service_1.ImportBankService,
            ai_preview_service_1.ImportBankAiPreviewService,
            ai_pdf_service_1.ImportBankAiPdfService,
            import_bank_dedup_service_1.ImportBankDedupService,
            mapping_service_1.MappingService,
            signature_service_1.SignatureService,
            statement_ai_service_1.StatementAiService,
        ],
    })
], ImportBankModule);
//# sourceMappingURL=import-bank.module.js.map