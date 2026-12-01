"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const request = require("supertest");
const constants_1 = require("@nestjs/common/constants");
const public_api_enabled_guard_1 = require("../../oauth/guards/public-api-enabled.guard");
const oauth_scopes_1 = require("../../oauth/oauth-scopes");
const oauth_token_service_1 = require("../../oauth/oauth-token.service");
const oauth_token_controller_1 = require("../../oauth/oauth-token.controller");
const public_account_controller_1 = require("../controllers/public-account.controller");
const public_analytics_controller_1 = require("../controllers/public-analytics.controller");
const public_accounts_controller_1 = require("../controllers/public-accounts.controller");
const public_categories_controller_1 = require("../controllers/public-categories.controller");
const public_expenses_controller_1 = require("../controllers/public-expenses.controller");
const public_budgets_controller_1 = require("../controllers/public-budgets.controller");
const public_incomes_controller_1 = require("../controllers/public-incomes.controller");
const require_scopes_decorator_1 = require("../decorators/require-scopes.decorator");
const token_only_decorator_1 = require("../decorators/token-only.decorator");
const public_api_error_1 = require("../public-api-error");
const openapi_1 = require("./openapi");
const openapi_test_utils_1 = require("./openapi.test-utils");
const public_docs_controller_1 = require("./public-docs.controller");
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
function operations(doc) {
    return Object.entries(doc.paths).flatMap(([path, item]) => METHODS.filter((m) => item[m]).map((method) => ({ path, method, op: item[method] })));
}
const errorRef = (op, status) => op.responses[status]?.content?.['application/json']?.schema?.$ref;
describe('public OpenAPI document', () => {
    let app;
    let doc;
    beforeAll(async () => {
        ({ app, structure: doc } = await (0, openapi_test_utils_1.buildTestStructure)());
    }, 120_000);
    it('publishes only /public/v1/* plus /oauth/token and /oauth/revoke', () => {
        const paths = Object.keys(doc.paths);
        expect(paths.length).toBeGreaterThan(0);
        const outside = paths.filter((p) => !p.startsWith('/public/v1/') && p !== '/oauth/token' && p !== '/oauth/revoke');
        expect(outside).toEqual([]);
    });
    it('contains no api/v1 route and none of the internal OAuth routes', () => {
        const json = JSON.stringify(doc.paths);
        expect(json).not.toContain('/api/v1/');
        for (const internal of ['developer', 'connected-apps', 'authorize', '/public/docs']) {
            expect(Object.keys(doc.paths).filter((p) => p.includes(internal))).toEqual([]);
        }
    });
    it('documents exactly the public operations, each with an explicit operationId', () => {
        const ids = operations(doc).map((o) => o.op.operationId).sort();
        expect(ids).toEqual([
            'createBudget',
            'createExpense',
            'createIncome',
            'deleteBudget',
            'deleteExpense',
            'deleteIncome',
            'getAccount',
            'getAnalyticsByCategory',
            'getAnalyticsMonthly',
            'getAnalyticsSummary',
            'getBudget',
            'getExpense',
            'getExpenseReceipt',
            'getIncome',
            'issueToken',
            'listAccounts',
            'listBudgets',
            'listCategories',
            'listExpenseChanges',
            'listExpenses',
            'listIncomeChanges',
            'listIncomes',
            'revokeToken',
            'updateBudget',
            'updateExpense',
            'updateIncome',
        ].sort());
    });
    it('publishes the frozen phase 2 schema names', () => {
        const names = Object.keys(doc.components.schemas ?? {});
        for (const name of [
            'PublicIncome',
            'PublicIncomeList',
            'PublicIncomeChanges',
            'PublicBudget',
            'PublicBudgetList',
            'PublicBudgetProgress',
            'PublicBudgetAllocation',
            'PublicAnalyticsSummary',
            'PublicAnalyticsByCategory',
            'PublicAnalyticsMonthly',
        ]) {
            expect(names).toContain(name);
        }
    });
    it('every /public/v1 operation lists 400/401/403/404/429 with the shared error schema', () => {
        for (const { path, op } of operations(doc).filter((o) => o.path.startsWith('/public/v1/'))) {
            for (const status of [400, 401, 403, 404, 429]) {
                expect({ path, status, ref: errorRef(op, status) }).toEqual({
                    path,
                    status,
                    ref: '#/components/schemas/PublicApiErrorResponse',
                });
            }
        }
    });
    it('the OAuth endpoints list their RFC 6749 errors with the shared OAuth error schema', () => {
        for (const { path, op } of operations(doc).filter((o) => o.path.startsWith('/oauth/'))) {
            for (const status of [400, 401, 404, 429]) {
                expect({ path, status, ref: errorRef(op, status) }).toEqual({
                    path,
                    status,
                    ref: '#/components/schemas/OAuthErrorResponse',
                });
            }
        }
    });
    it('the error schemas enumerate exactly the codes the code can return', () => {
        const schemas = doc.components.schemas;
        expect(schemas.PublicApiErrorObject.properties.code.enum).toEqual([...public_api_error_1.PUBLIC_API_ERROR_CODES]);
        expect(schemas.OAuthErrorResponse.properties.error.enum).toEqual([...oauth_token_service_1.OAUTH_TOKEN_ERROR_CODES]);
    });
    it('declares the oauth2 authorization-code scheme with the real URLs and every scope', () => {
        const scheme = doc.components.securitySchemes.oauth2;
        expect(scheme.type).toBe('oauth2');
        expect(scheme.flows.authorizationCode.authorizationUrl).toBe(openapi_1.AUTHORIZE_URL);
        expect(openapi_1.AUTHORIZE_URL).toBe('https://app.ai-budget.pl/authorize');
        expect(scheme.flows.authorizationCode.tokenUrl).toBe(openapi_1.TOKEN_URL);
        expect(openapi_1.TOKEN_URL).toBe('https://api.ai-budget.pl/oauth/token');
        expect(Object.keys(scheme.flows.authorizationCode.scopes).sort()).toEqual([...oauth_scopes_1.PUBLIC_SCOPES].sort());
    });
    it('each operation publishes exactly the scopes its route enforces', () => {
        const controllers = [public_account_controller_1.PublicAccountController, public_accounts_controller_1.PublicAccountsController, public_analytics_controller_1.PublicAnalyticsController, public_budgets_controller_1.PublicBudgetsController, public_categories_controller_1.PublicCategoriesController, public_expenses_controller_1.PublicExpensesController, public_incomes_controller_1.PublicIncomesController];
        const enforced = new Map();
        for (const ctrl of controllers) {
            const proto = ctrl.prototype;
            for (const name of Object.getOwnPropertyNames(proto)) {
                if (name === 'constructor')
                    continue;
                const scopes = Reflect.getMetadata(require_scopes_decorator_1.REQUIRE_SCOPES_KEY, proto[name]);
                const tokenOnly = Reflect.getMetadata(token_only_decorator_1.TOKEN_ONLY_KEY, proto[name]) === true;
                const opId = Reflect.getMetadata('swagger/apiOperation', proto[name])?.operationId;
                if (opId && (scopes || tokenOnly))
                    enforced.set(opId, scopes ?? []);
            }
        }
        const publicOps = operations(doc).filter((o) => o.path.startsWith('/public/v1/'));
        expect(enforced.size).toBe(publicOps.length);
        for (const { op } of publicOps) {
            expect({ op: op.operationId, security: op.security }).toEqual({
                op: op.operationId,
                security: [{ oauth2: enforced.get(op.operationId) }],
            });
        }
    });
    it('the OAuth endpoints document both body encodings and no bearer security', () => {
        const tokenOps = operations(doc).filter((o) => o.path.startsWith('/oauth/'));
        expect(tokenOps).toHaveLength(2);
        for (const { op } of tokenOps) {
            const body = op.requestBody;
            expect(Object.keys(body.content).sort()).toEqual(['application/json', 'application/x-www-form-urlencoded']);
            expect(body.content['application/json'].schema.$ref).toMatch(/OAuth(Token|Revoke)Request$/);
            expect(op.security).toBeUndefined();
        }
        const paramTypes = Reflect.getMetadata('design:paramtypes', oauth_token_controller_1.OAuthTokenController.prototype, 'token');
        expect(paramTypes[0]).toBe(Object);
    });
    it('documents the Idempotency-Key header on create and both success statuses', () => {
        const create = operations(doc).find((o) => o.op.operationId === 'createExpense').op;
        const header = (create.parameters ?? []).find((p) => 'name' in p && p.name === 'Idempotency-Key');
        expect(header).toMatchObject({ in: 'header', required: true });
        expect(Object.keys(create.responses)).toEqual(expect.arrayContaining(['200', '201', '409', '422']));
    });
    it('listAccounts needs no scope and no X-Account-Id; every other /public/v1 operation has an optional one', () => {
        const publicOps = operations(doc).filter((o) => o.path.startsWith('/public/v1/'));
        const list = publicOps.find((o) => o.op.operationId === 'listAccounts').op;
        expect(list.security).toEqual([{ oauth2: [] }]);
        expect((list.parameters ?? []).some((p) => 'name' in p && p.name === 'X-Account-Id')).toBe(false);
        for (const { op } of publicOps.filter((o) => o.op.operationId !== 'listAccounts')) {
            const header = (op.parameters ?? []).find((p) => 'name' in p && p.name === 'X-Account-Id');
            expect({ op: op.operationId, in: header?.in, required: header?.required ?? false }).toEqual({
                op: op.operationId,
                in: 'header',
                required: false,
            });
        }
    });
    it('the X-Account-Id description comes from the one shared text key in every language', () => {
        for (const lang of openapi_1.DOC_LANGS) {
            const { document, missing } = (0, openapi_1.buildPublicOpenApi)(app, lang, doc);
            expect(missing).toEqual([]);
            const descriptions = operations(document)
                .flatMap((o) => (o.op.parameters ?? []).filter((p) => 'name' in p && p.name === 'X-Account-Id'))
                .map((p) => p.description);
            expect(descriptions.length).toBeGreaterThan(0);
            expect(new Set(descriptions).size).toBe(1);
            expect(descriptions[0]).toContain('account_required');
        }
    });
    it.each(openapi_1.DOC_LANGS)('builds the %s document: texts applied, guide under a language switcher', (lang) => {
        const { document, missing } = (0, openapi_1.buildPublicOpenApi)(app, lang, doc);
        expect(missing).toEqual([]);
        expect(document.info.description).toMatch(/^.*(English|Polski|Русский).*\n\n/);
        for (const other of openapi_1.DOC_LANGS.filter((l) => l !== lang)) {
            expect(document.info.description).toContain(`(/public/docs/${other})`);
        }
        expect(operations(document).every((o) => (o.op.summary ?? '').length > 0)).toBe(true);
        expect(operations(doc).every((o) => !o.op.summary)).toBe(true);
    });
    describe('served routes', () => {
        let server;
        beforeAll(() => {
            (0, openapi_1.setupPublicDocs)(app, (m) => {
                throw new Error(m);
            });
            server = app.getHttpAdapter().getInstance();
        });
        it.each(openapi_1.DOC_LANGS)('/public/docs/%s serves Swagger UI and /openapi.json the localized document', async (lang) => {
            const html = await request(server).get(`/public/docs/${lang}`);
            expect(html.status).toBe(200);
            expect(html.text).toContain('swagger-ui');
            const init = await request(server).get(`/public/docs/${lang}/swagger-ui-init.js`);
            expect(init.status).toBe(200);
            expect(init.text).toContain('usePkceWithAuthorizationCodeGrant');
            expect(init.text).toContain('"oauth2RedirectUrl": "https://api.ai-budget.pl/public/docs/oauth2-redirect.html"');
            const json = await request(server).get(`/public/docs/${lang}/openapi.json`);
            expect(json.status).toBe(200);
            const served = json.body;
            expect(served.components?.securitySchemes?.oauth2).toBeDefined();
            expect(served.info.description).toContain(`**${{ en: 'English', pl: 'Polski', ru: 'Русский' }[lang]}**`);
        });
    });
});
describe('pickDocsLang', () => {
    it.each([
        [undefined, 'en'],
        ['', 'en'],
        ['pl-PL,pl;q=0.9,en;q=0.8', 'pl'],
        ['ru', 'ru'],
        ['uk-UA,uk;q=0.9', 'en'],
        ['de-DE,de;q=0.9,ru;q=0.5,pl;q=0.4', 'ru'],
        ['en;q=0.5,pl;q=0.9', 'pl'],
        ['pl;q=0', 'en'],
        ['*', 'en'],
    ])('%p → %s', (header, lang) => {
        expect((0, openapi_1.pickDocsLang)(header)).toBe(lang);
    });
});
describe('PublicDocsController', () => {
    it('is flag-guarded (404 while PUBLIC_API_ENABLED is off)', () => {
        expect(Reflect.getMetadata(constants_1.GUARDS_METADATA, public_docs_controller_1.PublicDocsController)).toEqual([public_api_enabled_guard_1.PublicApiEnabledGuard]);
    });
    it('302s to the language picked from Accept-Language and varies on it', () => {
        const headers = {};
        const res = {
            setHeader: (k, v) => (headers[k] = v),
            redirect: jest.fn(),
        };
        new public_docs_controller_1.PublicDocsController().redirect('ru-RU,ru;q=0.9', res);
        expect(res.redirect).toHaveBeenCalledWith(302, '/public/docs/ru');
        expect(headers.Vary).toBe('Accept-Language');
    });
    it('resolves the popup page lazily, once, and never at module load (I1)', () => {
        const resolve = jest.fn(() => '/x/swagger-ui-dist/oauth2-redirect.html');
        const lazy = (0, public_docs_controller_1.createRedirectHtmlResolver)(resolve);
        expect(resolve).not.toHaveBeenCalled();
        expect(lazy()).toBe('/x/swagger-ui-dist/oauth2-redirect.html');
        expect(lazy()).toBe('/x/swagger-ui-dist/oauth2-redirect.html');
        expect(resolve).toHaveBeenCalledTimes(1);
    });
    it('answers 404 instead of crashing when the popup page cannot be resolved', () => {
        const lazy = (0, public_docs_controller_1.createRedirectHtmlResolver)(() => {
            throw new Error('Cannot find module');
        });
        expect(lazy()).toBeNull();
        const res = { sendFile: jest.fn(), status: jest.fn().mockReturnThis(), end: jest.fn() };
        new public_docs_controller_1.PublicDocsController(lazy).oauth2Redirect(res);
        expect(res.sendFile).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(404);
    });
    it('serves the Swagger UI OAuth2 popup page shared by every language', () => {
        const res = { sendFile: jest.fn() };
        new public_docs_controller_1.PublicDocsController().oauth2Redirect(res);
        const file = res.sendFile.mock.calls[0][0];
        expect(file).toMatch(/swagger-ui-dist[\\/]oauth2-redirect\.html$/);
        expect((0, fs_1.existsSync)(file)).toBe(true);
    });
});
//# sourceMappingURL=openapi.spec.js.map