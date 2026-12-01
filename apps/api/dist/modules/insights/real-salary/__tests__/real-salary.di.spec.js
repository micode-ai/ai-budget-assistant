"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../../../database/prisma.service");
const cache_service_1 = require("../../../../common/cache/cache.service");
const exchange_rate_service_1 = require("../../../currency-exchange/exchange-rate.service");
const price_history_service_1 = require("../../../price-history/price-history.service");
const real_salary_service_1 = require("../real-salary.service");
const real_salary_brief_pdf_1 = require("../real-salary-brief.pdf");
const official_inflation_service_1 = require("../official-inflation.service");
const coicop_classifier_service_1 = require("../coicop-classifier.service");
const eurostat_client_1 = require("../eurostat.client");
describe('real-salary module DI wiring', () => {
    it('resolves RealSalaryService and CoicopClassifierService from the container', async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            providers: [
                real_salary_service_1.RealSalaryService,
                real_salary_brief_pdf_1.RealSalaryBriefPdf,
                official_inflation_service_1.OfficialInflationService,
                coicop_classifier_service_1.CoicopClassifierService,
                eurostat_client_1.EurostatClient,
                { provide: prisma_service_1.PrismaService, useValue: {} },
                { provide: cache_service_1.CacheService, useValue: {} },
                { provide: exchange_rate_service_1.ExchangeRateService, useValue: {} },
                { provide: price_history_service_1.PriceHistoryService, useValue: {} },
                { provide: config_1.ConfigService, useValue: { get: () => undefined } },
            ],
        }).compile();
        expect(moduleRef.get(real_salary_service_1.RealSalaryService)).toBeDefined();
        expect(moduleRef.get(coicop_classifier_service_1.CoicopClassifierService)).toBeDefined();
    });
});
//# sourceMappingURL=real-salary.di.spec.js.map