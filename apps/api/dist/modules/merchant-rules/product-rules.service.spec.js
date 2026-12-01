"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const product_rules_service_1 = require("./product-rules.service");
describe('normalizeProductName', () => {
    it('reduces a product to letters and digits so the same line matches across receipts', () => {
        expect((0, product_rules_service_1.normalizeProductName)('  Mleko Łaciate 3,2% 1L ')).toBe('mlekolaciate321l');
    });
});
describe('ProductRulesService', () => {
    const makePrisma = () => ({
        productCategoryRule: {
            findMany: jest.fn().mockResolvedValue([
                { canonicalNameNormalized: 'piwozywiec500ml', categoryId: 'c-alc' },
            ]),
            upsert: jest.fn().mockResolvedValue({}),
            deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
    });
    it('returns rules as a normalized-name → categoryId map', async () => {
        const prisma = makePrisma();
        const service = new product_rules_service_1.ProductRulesService(prisma);
        const map = await service.getRulesMap('acc-1');
        expect(map.get('piwozywiec500ml')).toBe('c-alc');
        expect(prisma.productCategoryRule.findMany).toHaveBeenCalledWith({
            where: { accountId: 'acc-1' },
            select: { canonicalNameNormalized: true, categoryId: true },
        });
    });
    it('upserts one rule per product, normalizing the key', async () => {
        const prisma = makePrisma();
        const service = new product_rules_service_1.ProductRulesService(prisma);
        await service.upsertRules('acc-1', [{ ruleKey: '  Piwo Żywiec 500ml', categoryId: 'c-alc' }]);
        expect(prisma.productCategoryRule.upsert).toHaveBeenCalledWith({
            where: { accountId_canonicalNameNormalized: { accountId: 'acc-1', canonicalNameNormalized: 'piwozywiec500ml' } },
            create: { accountId: 'acc-1', canonicalNameNormalized: 'piwozywiec500ml', categoryId: 'c-alc' },
            update: { categoryId: 'c-alc' },
        });
    });
    it('skips entries with a blank name and never throws', async () => {
        const prisma = makePrisma();
        prisma.productCategoryRule.upsert.mockRejectedValueOnce(new Error('db down'));
        const service = new product_rules_service_1.ProductRulesService(prisma);
        await expect(service.upsertRules('acc-1', [
            { ruleKey: '   ', categoryId: 'c-alc' },
            { ruleKey: 'chleb', categoryId: 'c-food' },
        ])).resolves.toBeUndefined();
        expect(prisma.productCategoryRule.upsert).toHaveBeenCalledTimes(1);
    });
    it('forgets a rule only while it still points at the category the expense taught', async () => {
        const prisma = makePrisma();
        const service = new product_rules_service_1.ProductRulesService(prisma);
        await service.forgetRules('acc-1', [
            { ruleKey: 'Chleb Wieloz. 450g', categoryId: 'c-build' },
            { ruleKey: '', categoryId: 'c-build' },
        ]);
        expect(prisma.productCategoryRule.deleteMany).toHaveBeenCalledTimes(1);
        expect(prisma.productCategoryRule.deleteMany).toHaveBeenCalledWith({
            where: { accountId: 'acc-1', canonicalNameNormalized: 'chlebwieloz450g', categoryId: 'c-build' },
        });
    });
    it('never throws when forgetting fails', async () => {
        const prisma = makePrisma();
        prisma.productCategoryRule.deleteMany.mockRejectedValueOnce(new Error('db down'));
        const service = new product_rules_service_1.ProductRulesService(prisma);
        await expect(service.forgetRules('acc-1', [{ ruleKey: 'x', categoryId: 'c' }])).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=product-rules.service.spec.js.map