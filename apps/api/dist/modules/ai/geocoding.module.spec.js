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
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const testing_1 = require("@nestjs/testing");
const prisma_service_1 = require("../../database/prisma.service");
const geocoding_module_1 = require("./geocoding.module");
const geocoding_service_1 = require("./services/geocoding.service");
const mockPrisma = {
    geocodeCache: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
    },
};
let MockDatabaseModule = class MockDatabaseModule {
};
MockDatabaseModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        providers: [{ provide: prisma_service_1.PrismaService, useValue: mockPrisma }],
        exports: [prisma_service_1.PrismaService],
    })
], MockDatabaseModule);
let ConsumerA = class ConsumerA {
    constructor(geocoding) {
        this.geocoding = geocoding;
    }
};
ConsumerA = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [geocoding_service_1.GeocodingService])
], ConsumerA);
let ConsumerB = class ConsumerB {
    constructor(geocoding) {
        this.geocoding = geocoding;
    }
};
ConsumerB = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [geocoding_service_1.GeocodingService])
], ConsumerB);
let ConsumerModuleA = class ConsumerModuleA {
};
ConsumerModuleA = __decorate([
    (0, common_1.Module)({ imports: [geocoding_module_1.GeocodingModule], providers: [ConsumerA], exports: [ConsumerA] })
], ConsumerModuleA);
let ConsumerModuleB = class ConsumerModuleB {
};
ConsumerModuleB = __decorate([
    (0, common_1.Module)({ imports: [geocoding_module_1.GeocodingModule], providers: [ConsumerB], exports: [ConsumerB] })
], ConsumerModuleB);
describe('GeocodingModule sharing across two consumer modules', () => {
    beforeEach(() => {
        mockPrisma.geocodeCache.findUnique.mockClear();
        mockPrisma.geocodeCache.upsert.mockClear();
    });
    it('resolves the SAME GeocodingService instance for two independent importing modules', async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            imports: [MockDatabaseModule, ConsumerModuleA, ConsumerModuleB],
        }).compile();
        const a = moduleRef.get(ConsumerA);
        const b = moduleRef.get(ConsumerB);
        expect(a.geocoding).toBeInstanceOf(geocoding_service_1.GeocodingService);
        expect(a.geocoding).toBe(b.geocoding);
        await moduleRef.close();
    });
    it('throttles Nominatim calls made through two different consumer modules as one aggregate stream', async () => {
        const moduleRef = await testing_1.Test.createTestingModule({
            imports: [MockDatabaseModule, ConsumerModuleA, ConsumerModuleB],
        }).compile();
        const a = moduleRef.get(ConsumerA);
        const b = moduleRef.get(ConsumerB);
        const requestTimestamps = [];
        global.fetch = jest.fn().mockImplementation(async () => {
            requestTimestamps.push(Date.now());
            return {
                ok: true,
                json: async () => [{ lat: '52.23', lon: '21.01', display_name: 'Test Place' }],
            };
        });
        await Promise.all([
            a.geocoding.geocode('Marszalkowska 10, Warszawa'),
            b.geocoding.geocode('Nowy Swiat 20, Warszawa'),
        ]);
        expect(requestTimestamps).toHaveLength(2);
        const gapMs = requestTimestamps[1] - requestTimestamps[0];
        expect(gapMs).toBeGreaterThanOrEqual(1000);
        await moduleRef.close();
    }, 10000);
});
//# sourceMappingURL=geocoding.module.spec.js.map