"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const oauth_scopes_1 = require("../../oauth/oauth-scopes");
const oauth_token_service_1 = require("../../oauth/oauth-token.service");
const public_api_error_1 = require("../public-api-error");
const openapi_1 = require("./openapi");
const openapi_test_utils_1 = require("./openapi.test-utils");
describe('public docs texts', () => {
    let structure;
    beforeAll(async () => {
        ({ structure } = await (0, openapi_test_utils_1.buildTestStructure)());
    }, 120_000);
    const keysOf = (lang) => Object.keys(openapi_1.DOC_TEXTS[lang]).sort();
    it('en, pl and ru have identical key sets', () => {
        for (const lang of openapi_1.DOC_LANGS) {
            const onlyHere = keysOf(lang).filter((k) => !(k in openapi_1.DOC_TEXTS.en));
            const missingHere = keysOf('en').filter((k) => !(k in openapi_1.DOC_TEXTS[lang]));
            expect({ lang, onlyHere, missingHere }).toEqual({ lang, onlyHere: [], missingHere: [] });
        }
    });
    it.each(openapi_1.DOC_LANGS)('%s has a text for every operation, parameter, response, schema field and scope', (lang) => {
        const missing = [...new Set((0, openapi_1.textSlots)(structure).map((s) => s.key))].filter((k) => openapi_1.DOC_TEXTS[lang][k] === undefined);
        expect(missing).toEqual([]);
    });
    it.each(openapi_1.DOC_LANGS)('%s has no stale key (every key fills a slot of the document)', (lang) => {
        const slots = new Set([...(0, openapi_1.textSlots)(structure).map((s) => s.key), ...openapi_1.NON_DOCUMENT_TEXT_KEYS]);
        expect(keysOf(lang).filter((k) => !slots.has(k))).toEqual([]);
    });
    it('every operation has a summary and a description key (spot check of the slot walker)', () => {
        const keys = new Set((0, openapi_1.textSlots)(structure).map((s) => s.key));
        for (const id of ['listExpenses', 'createExpense', 'listExpenseChanges', 'issueToken']) {
            expect(keys.has(`op.${id}.summary`) && keys.has(`op.${id}.description`)).toBe(true);
        }
        for (const scope of oauth_scopes_1.PUBLIC_SCOPES)
            expect(keys.has(`scope.${scope}`)).toBe(true);
        expect(keys.has('schema.PublicExpense.amount')).toBe(true);
        expect(keys.has('op.listExpenses.param.cursor')).toBe(true);
        expect(keys.has('error.public.401')).toBe(true);
    });
    it.each(openapi_1.DOC_LANGS)('%s texts are non-empty', (lang) => {
        expect(Object.entries(openapi_1.DOC_TEXTS[lang]).filter(([, v]) => !v.trim()).map(([k]) => k)).toEqual([]);
    });
    it('pl and ru are translated, not copies of the English text', () => {
        const sameEverywhere = new Set(['info.title']);
        for (const lang of ['pl', 'ru']) {
            const copied = Object.keys(openapi_1.DOC_TEXTS.en).filter((k) => !sameEverywhere.has(k) && openapi_1.DOC_TEXTS[lang][k] === openapi_1.DOC_TEXTS.en[k]);
            expect({ lang, copied }).toEqual({ lang, copied: [] });
        }
        const noCyrillic = Object.entries(openapi_1.DOC_TEXTS.ru).filter(([k, v]) => !sameEverywhere.has(k) && !/[а-яё]/i.test(v)).map(([k]) => k);
        expect(noCyrillic).toEqual([]);
    });
    describe('guides', () => {
        const codeBlocks = (md) => md.match(/```[\s\S]*?```/g) ?? [];
        it.each(openapi_1.DOC_LANGS)('%s guide states the facts integrators depend on', (lang) => {
            const guide = (0, openapi_1.readGuide)(lang);
            const required = [
                'https://app.ai-budget.pl/authorize',
                'https://api.ai-budget.pl/oauth/token',
                'https://api.ai-budget.pl/public/v1/expenses',
                '/public/v1/expenses/changes',
                'response_type=code',
                'code_challenge_method=S256',
                'Idempotency-Key',
                'X-Account-Id',
                'account_ids',
                '/public/v1/accounts',
                'encrypted_fields',
                'next_cursor',
                'X-RateLimit-Limit',
                'X-RateLimit-Remaining',
                'Retry-After',
                ...oauth_scopes_1.PUBLIC_SCOPES,
                ...public_api_error_1.PUBLIC_API_ERROR_CODES,
                ...oauth_token_service_1.OAUTH_TOKEN_ERROR_CODES,
            ];
            expect(required.filter((fact) => !guide.includes(fact))).toEqual([]);
        });
        it('code samples are identical in every language', () => {
            const en = codeBlocks((0, openapi_1.readGuide)('en'));
            expect(en.length).toBeGreaterThanOrEqual(4);
            for (const lang of openapi_1.DOC_LANGS)
                expect(codeBlocks((0, openapi_1.readGuide)(lang))).toEqual(en);
        });
        it('guides have the same section structure', () => {
            const headings = (md) => (md.match(/^#{1,4} /gm) ?? []).join('');
            for (const lang of openapi_1.DOC_LANGS)
                expect(headings((0, openapi_1.readGuide)(lang))).toBe(headings((0, openapi_1.readGuide)('en')));
        });
    });
});
//# sourceMappingURL=texts.spec.js.map