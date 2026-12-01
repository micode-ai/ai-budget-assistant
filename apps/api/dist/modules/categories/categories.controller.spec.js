"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const request = require("supertest");
const categories_controller_1 = require("./categories.controller");
const categories_service_1 = require("./categories.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const account_context_middleware_1 = require("../../common/middleware/account-context.middleware");
const account_role_guard_1 = require("../accounts/guards/account-role.guard");
const prisma_service_1 = require("../../database/prisma.service");
const embedding_service_1 = require("../ai/services/embedding.service");
const cache_service_1 = require("../../common/cache/cache.service");
const passThrough = {
    canActivate: (ctx) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { id: 'user-1' };
        req.accountId = 'acc-1';
        req.accountRole = 'owner';
        return true;
    },
};
describe('CategoriesController - server-owned key fields through the real ValidationPipe', () => {
    let app;
    const stored = { id: 'k1', accountId: 'acc-1', name: 'Groceries', type: 'expense', systemKey: 'groceries', isDeleted: false };
    const prisma = {
        category: {
            findFirst: jest.fn(),
            findMany: jest.fn().mockResolvedValue([]),
            update: jest.fn().mockImplementation(({ data }) => Promise.resolve({ ...stored, ...data })),
            create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'new', ...data })),
            count: jest.fn().mockResolvedValue(0),
        },
    };
    beforeAll(async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            controllers: [categories_controller_1.CategoriesController],
            providers: [
                categories_service_1.CategoriesService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: embedding_service_1.EmbeddingService, useValue: { embedAndStore: jest.fn().mockResolvedValue(undefined) } },
                { provide: cache_service_1.CacheService, useValue: { delByPrefix: jest.fn().mockResolvedValue(undefined) } },
            ],
        })
            .overrideGuard(jwt_auth_guard_1.JwtAuthGuard).useValue(passThrough)
            .overrideGuard(account_context_middleware_1.AccountContextGuard).useValue(passThrough)
            .overrideGuard(account_role_guard_1.AccountRoleGuard).useValue(passThrough)
            .compile();
        app = moduleRef.createNestApplication();
        app.useGlobalPipes(new common_1.ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
            transformOptions: { enableImplicitConversion: true },
        }));
        await app.init();
    });
    afterAll(() => app.close());
    beforeEach(() => {
        prisma.category.findFirst.mockReset().mockResolvedValue(stored);
        prisma.category.update.mockClear();
        prisma.category.create.mockClear();
    });
    it('PATCH with systemKey/nameCustomized succeeds and leaves the key unchanged', async () => {
        const res = await request(app.getHttpServer())
            .patch('/categories/k1')
            .send({ color: '#000', systemKey: 'alcohol', nameCustomized: true });
        expect(res.status).toBe(200);
        const data = prisma.category.update.mock.calls[0][0].data;
        expect(data).toEqual({ color: '#000' });
        expect(res.body.systemKey).toBe('groceries');
    });
    it('POST with systemKey succeeds and the stored key comes from the catalog, not the body', async () => {
        prisma.category.findFirst.mockResolvedValue(null);
        const res = await request(app.getHttpServer())
            .post('/categories')
            .send({ name: 'Piwo', type: 'expense', systemKey: 'alcohol', nameCustomized: true });
        expect(res.status).toBe(201);
        expect(prisma.category.create.mock.calls[0][0].data.systemKey).toBeNull();
        expect(prisma.category.create.mock.calls[0][0].data.nameCustomized).toBeUndefined();
    });
});
//# sourceMappingURL=categories.controller.spec.js.map