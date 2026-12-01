"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceDigestModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const insights_module_1 = require("../insights/insights.module");
const shopping_list_module_1 = require("../shopping-list/shopping-list.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const currency_exchange_module_1 = require("../currency-exchange/currency-exchange.module");
const digest_channel_registry_1 = require("./digest-channel.registry");
const voice_digest_facts_service_1 = require("./voice-digest-facts.service");
const voice_digest_narrator_service_1 = require("./voice-digest-narrator.service");
const tts_service_1 = require("./tts.service");
const voice_digest_service_1 = require("./voice-digest.service");
const voice_digest_cron_1 = require("./voice-digest.cron");
let VoiceDigestModule = class VoiceDigestModule {
};
exports.VoiceDigestModule = VoiceDigestModule;
exports.VoiceDigestModule = VoiceDigestModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [insights_module_1.InsightsModule, shopping_list_module_1.ShoppingListModule, subscriptions_module_1.SubscriptionsModule, currency_exchange_module_1.CurrencyExchangeModule, config_1.ConfigModule],
        providers: [
            digest_channel_registry_1.DigestChannelRegistry,
            voice_digest_facts_service_1.VoiceDigestFactsService,
            voice_digest_narrator_service_1.VoiceDigestNarratorService,
            tts_service_1.TtsService,
            voice_digest_service_1.VoiceDigestService,
            voice_digest_cron_1.VoiceDigestCron,
        ],
        exports: [digest_channel_registry_1.DigestChannelRegistry, voice_digest_service_1.VoiceDigestService],
    })
], VoiceDigestModule);
//# sourceMappingURL=voice-digest.module.js.map