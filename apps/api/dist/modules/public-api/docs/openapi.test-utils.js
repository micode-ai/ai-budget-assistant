"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDocsTestApp = createDocsTestApp;
exports.buildTestStructure = buildTestStructure;
const testing_1 = require("@nestjs/testing");
const app_module_1 = require("../../../app.module");
const global_prefix_exclusions_1 = require("../../../global-prefix-exclusions");
const openapi_1 = require("./openapi");
async function createDocsTestApp() {
    const moduleRef = await testing_1.Test.createTestingModule({ imports: [app_module_1.AppModule] }).compile({ preview: true });
    const app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1', { exclude: global_prefix_exclusions_1.GLOBAL_PREFIX_EXCLUDED_ROUTES });
    return app;
}
async function buildTestStructure() {
    const app = await createDocsTestApp();
    return { app, structure: (0, openapi_1.buildPublicOpenApiStructure)(app) };
}
//# sourceMappingURL=openapi.test-utils.js.map