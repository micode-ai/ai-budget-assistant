"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeafletsModule = void 0;
const common_1 = require("@nestjs/common");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const price_history_module_1 = require("../price-history/price-history.module");
const receipt_pdf_service_1 = require("../ai/services/receipt-pdf.service");
const leaflets_controller_1 = require("./leaflets.controller");
const leaflets_service_1 = require("./leaflets.service");
const leaflet_reader_service_1 = require("./leaflet-reader.service");
const leaflet_budget_service_1 = require("./leaflet-budget.service");
const leaflet_prune_cron_1 = require("./leaflet-prune.cron");
const community_promo_service_1 = require("./community-promo.service");
const leaflet_push_match_service_1 = require("./leaflet-push-match.service");
const leaflet_notification_ledger_service_1 = require("./leaflet-notification-ledger.service");
const leaflet_promo_push_cron_1 = require("./leaflet-promo-push.cron");
const leaflets_admin_controller_1 = require("./leaflets-admin.controller");
const leaflets_admin_service_1 = require("./leaflets-admin.service");
let LeafletsModule = class LeafletsModule {
};
exports.LeafletsModule = LeafletsModule;
exports.LeafletsModule = LeafletsModule = __decorate([
    (0, common_1.Module)({
        imports: [subscriptions_module_1.SubscriptionsModule, price_history_module_1.PriceHistoryModule],
        controllers: [leaflets_controller_1.LeafletsController, leaflets_admin_controller_1.LeafletsAdminController],
        providers: [
            leaflets_service_1.LeafletsService,
            leaflet_reader_service_1.LeafletReaderService,
            leaflet_budget_service_1.LeafletBudgetService,
            leaflet_prune_cron_1.LeafletPruneCron,
            receipt_pdf_service_1.ReceiptPdfService,
            community_promo_service_1.CommunityPromoService,
            leaflet_push_match_service_1.LeafletPushMatchService,
            leaflet_notification_ledger_service_1.LeafletNotificationLedger,
            leaflet_promo_push_cron_1.LeafletPromoPushCron,
            leaflets_admin_service_1.LeafletsAdminService,
        ],
        exports: [leaflets_service_1.LeafletsService, leaflet_reader_service_1.LeafletReaderService, leaflet_budget_service_1.LeafletBudgetService, community_promo_service_1.CommunityPromoService],
    })
], LeafletsModule);
//# sourceMappingURL=leaflets.module.js.map