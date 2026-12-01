"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const exchange_rate_service_1 = require("../../currency-exchange/exchange-rate.service");
const safe_to_spend_service_1 = require("../../insights/safe-to-spend.service");
const inflation_shield_service_1 = require("../../insights/inflation-shield.service");
const shopping_list_service_1 = require("../../shopping-list/shopping-list.service");
const real_salary_service_1 = require("../../insights/real-salary/real-salary.service");
const coicop_classifier_service_1 = require("../../insights/real-salary/coicop-classifier.service");
const usage_tracking_service_1 = require("../../subscriptions/usage-tracking.service");
const notifications_service_1 = require("../../notifications/notifications.service");
const digest_channel_registry_1 = require("../digest-channel.registry");
const voice_digest_facts_service_1 = require("../voice-digest-facts.service");
const voice_digest_narrator_service_1 = require("../voice-digest-narrator.service");
const tts_service_1 = require("../tts.service");
const voice_digest_service_1 = require("../voice-digest.service");
const voice_digest_cron_1 = require("../voice-digest.cron");
describe('voice-digest module DI wiring', () => {
    it('resolves VoiceDigestService and VoiceDigestCron from the container', async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            providers: [
                digest_channel_registry_1.DigestChannelRegistry,
                voice_digest_facts_service_1.VoiceDigestFactsService,
                voice_digest_narrator_service_1.VoiceDigestNarratorService,
                tts_service_1.TtsService,
                voice_digest_service_1.VoiceDigestService,
                voice_digest_cron_1.VoiceDigestCron,
                { provide: prisma_service_1.PrismaService, useValue: {} },
                { provide: cache_service_1.CacheService, useValue: {} },
                { provide: exchange_rate_service_1.ExchangeRateService, useValue: {} },
                { provide: safe_to_spend_service_1.SafeToSpendService, useValue: {} },
                { provide: inflation_shield_service_1.InflationShieldService, useValue: {} },
                { provide: shopping_list_service_1.ShoppingListService, useValue: {} },
                { provide: real_salary_service_1.RealSalaryService, useValue: {} },
                { provide: coicop_classifier_service_1.CoicopClassifierService, useValue: {} },
                { provide: usage_tracking_service_1.UsageTrackingService, useValue: {} },
                { provide: notifications_service_1.NotificationsService, useValue: {} },
                { provide: config_1.ConfigService, useValue: { get: () => undefined } },
            ],
        }).compile();
        expect(moduleRef.get(voice_digest_service_1.VoiceDigestService)).toBeDefined();
        expect(moduleRef.get(voice_digest_cron_1.VoiceDigestCron)).toBeDefined();
    });
});
//# sourceMappingURL=voice-digest.di.spec.js.map