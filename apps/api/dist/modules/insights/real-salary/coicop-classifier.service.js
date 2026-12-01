"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var CoicopClassifierService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CoicopClassifierService = exports.TOKENS_PER_CATEGORY = exports.CLASSIFY_BATCH = void 0;
exports.buildCoicopFormat = buildCoicopFormat;
exports.completionBudget = completionBudget;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("../../ai/services/model-resolver");
const log_cache_usage_1 = require("../../ai/utils/log-cache-usage");
const coicop_1 = require("./coicop");
exports.CLASSIFY_BATCH = 50;
exports.TOKENS_PER_CATEGORY = 12;
const TOKENS_OVERHEAD = 30;
function buildCoicopFormat(count) {
    const properties = {};
    const required = [];
    for (let i = 0; i < count; i++) {
        properties[String(i)] = { type: 'string', enum: [...coicop_1.DIVISIONS] };
        required.push(String(i));
    }
    return {
        type: 'json_schema',
        json_schema: {
            name: 'coicop_divisions',
            strict: true,
            schema: { type: 'object', additionalProperties: false, required, properties },
        },
    };
}
function completionBudget(count) {
    return TOKENS_OVERHEAD + count * exports.TOKENS_PER_CATEGORY;
}
const SYSTEM = `You map personal-finance expense category names to COICOP 2018 divisions.
Names may be in any language (Polish, Russian, Ukrainian, Belarusian, German, English, Dutch,
French, Spanish...). Map each given index to one code from:
${coicop_1.DIVISIONS.join(', ')}.
CP01 food & non-alcoholic drinks, groceries, supermarket.
CP02 alcohol & tobacco.
CP03 clothing & footwear.
CP04 housing: rent, utilities, electricity, gas, water, heating, repairs of the dwelling.
CP05 furnishings & household: furniture, appliances, home goods, shopping for the home, cleaning supplies, garden.
CP06 health: pharmacy, medicine, doctor, dentist, optician.
CP07 transport: fuel, car, parking, taxi, public transport, tickets, car service.
CP08 phone, internet & digital subscriptions: mobile plan, streaming, apps, software subscriptions.
CP09 recreation, culture & holidays: entertainment, hobbies, sport, gym, games, books, cinema, concerts,
     pets & pet food, toys, gifts, flowers, travel & holidays, package tours.
CP10 education: school, university, courses, tutoring.
CP11 restaurants & accommodation: restaurants, cafes, bars, takeaway, food delivery, hotels.
CP12 insurance & financial services: insurance, bank fees, commissions.
CP13 personal care & miscellaneous: beauty, cosmetics, hairdresser, barber, hygiene, kids' care and
     childcare, jewellery, other personal items.
Use TOTAL only when the name is a person's name (a family member, a friend), a pet's own name,
or a genuinely mixed or unknown category ("Other", "Misc", "Various", "Cash"). A generic name that
points at one kind of spending always gets that division, never TOTAL.
Examples: "Entertainment" → CP09, "Rozrywka" → CP09, "Развлечения" → CP09, "Розваги" → CP09,
"Freizeit" → CP09, "Sport" → CP09, "Подарки" → CP09, "Prezenty" → CP09, "Podróże" → CP09,
"Urlaub" → CP09, "Zwierzęta" → CP09, "Subskrypcje" → CP08, "Подписки" → CP08, "Abos" → CP08,
"Dom" → CP05, "Для дома" → CP05, "Haushalt" → CP05, "Uroda" → CP13, "Красота" → CP13,
"Dzieci" → CP13, "Дети" → CP13, "Kinder" → CP13, "Anna" → TOTAL, "Мама" → TOTAL,
"Burek" → TOTAL, "Inne" → TOTAL, "Разное" → TOTAL, "Sonstiges" → TOTAL.`;
let CoicopClassifierService = CoicopClassifierService_1 = class CoicopClassifierService {
    constructor(prisma, config, openai) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(CoicopClassifierService_1.name);
        const key = config.get('OPENAI_API_KEY');
        this.openai = openai ?? (key ? new openai_1.default({ apiKey: key, timeout: 10_000, maxRetries: 0 }) : null);
    }
    async ensureClassified(accountId) {
        try {
            const cats = await this.prisma.category.findMany({
                where: { accountId, type: 'expense', isDeleted: false, coicopDivision: null },
                select: { id: true, name: true, icon: true },
                take: exports.CLASSIFY_BATCH,
            });
            const rest = [];
            for (const c of cats) {
                const d = (0, coicop_1.divisionForSeedIcon)(c.icon);
                if (d)
                    await this.prisma.category.update({ where: { id: c.id }, data: { coicopDivision: d, coicopSource: 'seed' } });
                else
                    rest.push(c);
            }
            if (rest.length === 0 || !this.openai)
                return;
            let answer;
            try {
                const res = await this.openai.chat.completions.create({
                    model: model_resolver_1.CHEAP_MODEL,
                    temperature: 0,
                    max_tokens: completionBudget(rest.length),
                    response_format: buildCoicopFormat(rest.length),
                    messages: [
                        { role: 'system', content: SYSTEM },
                        { role: 'user', content: rest.map((c, i) => `${i}: ${c.name}`).join('\n') },
                    ],
                });
                (0, log_cache_usage_1.logCacheUsage)(this.logger, 'coicop-classifier', res.usage);
                answer = JSON.parse(res.choices?.[0]?.message?.content ?? '{}');
            }
            catch (e) {
                this.logger.warn(`COICOP classification failed, will retry: ${String(e)}`);
                return;
            }
            for (let i = 0; i < rest.length; i++) {
                const v = answer[String(i)];
                await this.prisma.category.update({
                    where: { id: rest[i].id },
                    data: { coicopDivision: (0, coicop_1.isDivision)(v) ? v : 'TOTAL', coicopSource: 'model' },
                });
            }
        }
        catch (e) {
            this.logger.warn(`COICOP classification skipped: ${String(e)}`);
        }
    }
};
exports.CoicopClassifierService = CoicopClassifierService;
exports.CoicopClassifierService = CoicopClassifierService = CoicopClassifierService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService, Object])
], CoicopClassifierService);
//# sourceMappingURL=coicop-classifier.service.js.map