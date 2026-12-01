"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHARED_PARAM_KEYS = exports.docsPath = exports.NON_DOCUMENT_TEXT_KEYS = exports.DOC_TAGS = exports.SWAGGER_OAUTH2_REDIRECT_URL = exports.TOKEN_URL = exports.AUTHORIZE_URL = exports.PUBLIC_API_BASE_URL = exports.DOC_TEXTS = exports.DOC_LANGS = void 0;
exports.buildPublicOpenApiStructure = buildPublicOpenApiStructure;
exports.textSlots = textSlots;
exports.applyTexts = applyTexts;
exports.readGuide = readGuide;
exports.buildPublicOpenApi = buildPublicOpenApi;
exports.setupPublicDocs = setupPublicDocs;
exports.pickDocsLang = pickDocsLang;
const fs_1 = require("fs");
const path_1 = require("path");
const swagger_1 = require("@nestjs/swagger");
const oauth_public_module_1 = require("../../oauth/oauth-public.module");
const oauth_scopes_1 = require("../../oauth/oauth-scopes");
const public_api_module_1 = require("../public-api.module");
const texts_en_1 = require("./texts.en");
const texts_pl_1 = require("./texts.pl");
const texts_ru_1 = require("./texts.ru");
exports.DOC_LANGS = ['en', 'pl', 'ru'];
exports.DOC_TEXTS = { en: texts_en_1.TEXTS_EN, pl: texts_pl_1.TEXTS_PL, ru: texts_ru_1.TEXTS_RU };
const LANG_NAMES = { en: 'English', pl: 'Polski', ru: 'Русский' };
exports.PUBLIC_API_BASE_URL = 'https://api.ai-budget.pl';
exports.AUTHORIZE_URL = 'https://app.ai-budget.pl/authorize';
exports.TOKEN_URL = `${exports.PUBLIC_API_BASE_URL}/oauth/token`;
exports.SWAGGER_OAUTH2_REDIRECT_URL = `${exports.PUBLIC_API_BASE_URL}/public/docs/oauth2-redirect.html`;
exports.DOC_TAGS = ['OAuth', 'Account', 'Categories', 'Expenses'];
exports.NON_DOCUMENT_TEXT_KEYS = ['ui.siteTitle'];
const SHARED_ERROR_SCHEMAS = {
    '#/components/schemas/PublicApiErrorResponse': { prefix: 'error.public', statuses: [400, 401, 403, 404, 429, 503] },
    '#/components/schemas/OAuthErrorResponse': { prefix: 'error.oauth', statuses: [400, 401, 404, 429, 503] },
};
const docsPath = (lang) => `public/docs/${lang}`;
exports.docsPath = docsPath;
function buildPublicOpenApiStructure(app) {
    const scopes = Object.fromEntries(oauth_scopes_1.PUBLIC_SCOPES.map((s) => [s, '']));
    let builder = new swagger_1.DocumentBuilder()
        .setTitle('AI Budget API')
        .setVersion('1')
        .addServer(exports.PUBLIC_API_BASE_URL)
        .addOAuth2({
        type: 'oauth2',
        flows: {
            authorizationCode: { authorizationUrl: exports.AUTHORIZE_URL, tokenUrl: exports.TOKEN_URL, refreshUrl: exports.TOKEN_URL, scopes },
        },
    }, 'oauth2');
    for (const tag of exports.DOC_TAGS)
        builder = builder.addTag(tag);
    return swagger_1.SwaggerModule.createDocument(app, builder.build(), {
        include: [public_api_module_1.PublicApiModule, oauth_public_module_1.OAuthPublicModule],
        operationIdFactory: (controllerKey, methodKey) => `${controllerKey}_${methodKey}`,
    });
}
exports.SHARED_PARAM_KEYS = ['X-Account-Id'];
function textSlots(doc) {
    const slots = [];
    const add = (key, set) => slots.push({ key, set });
    add('info.title', (v) => (doc.info.title = v));
    for (const server of doc.servers ?? []) {
        if (server.url === exports.PUBLIC_API_BASE_URL)
            add('server.production', (v) => (server.description = v));
    }
    for (const [name, scheme] of Object.entries(doc.components?.securitySchemes ?? {})) {
        if ('$ref' in scheme)
            continue;
        add(`security.${name}`, (v) => (scheme.description = v));
        const flowScopes = scheme.flows?.authorizationCode?.scopes ?? {};
        for (const scope of Object.keys(flowScopes))
            add(`scope.${scope}`, (v) => (flowScopes[scope] = v));
    }
    for (const tag of doc.tags ?? [])
        add(`tag.${tag.name}`, (v) => (tag.description = v));
    for (const pathItem of Object.values(doc.paths)) {
        for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
            const op = pathItem[method];
            if (!op)
                continue;
            const id = op.operationId ?? `${method} ?`;
            add(`op.${id}.summary`, (v) => (op.summary = v));
            add(`op.${id}.description`, (v) => (op.description = v));
            for (const param of op.parameters ?? []) {
                if ('$ref' in param)
                    continue;
                const key = exports.SHARED_PARAM_KEYS.includes(param.name) ? `param.${param.name}` : `op.${id}.param.${param.name}`;
                add(key, (v) => (param.description = v));
            }
            const body = op.requestBody;
            if (body && !('$ref' in body))
                add(`op.${id}.body`, (v) => (body.description = v));
            for (const [status, response] of Object.entries(op.responses ?? {})) {
                if (!response || '$ref' in response)
                    continue;
                add(responseKey(id, Number(status), response), (v) => (response.description = v));
            }
        }
    }
    for (const [name, schema] of Object.entries(doc.components?.schemas ?? {})) {
        if ('$ref' in schema)
            continue;
        add(`schema.${name}`, (v) => (schema.description = v));
        const props = schema.properties ?? {};
        for (const prop of Object.keys(props)) {
            add(`schema.${name}.${prop}`, (v) => {
                const current = props[prop];
                props[prop] = '$ref' in current ? { allOf: [{ $ref: current.$ref }], description: v } : { ...current, description: v };
            });
        }
    }
    return slots;
}
function responseKey(operationId, status, response) {
    const ref = response.content?.['application/json']?.schema?.$ref;
    const shared = ref ? SHARED_ERROR_SCHEMAS[ref] : undefined;
    if (shared && shared.statuses.includes(status))
        return `${shared.prefix}.${status}`;
    return `op.${operationId}.response.${status}`;
}
function applyTexts(doc, texts) {
    const missing = [];
    for (const slot of textSlots(doc)) {
        const value = texts[slot.key];
        if (value === undefined)
            missing.push(slot.key);
        else
            slot.set(value);
    }
    return [...new Set(missing)];
}
function readGuide(lang) {
    return (0, fs_1.readFileSync)((0, path_1.join)(__dirname, `guide.${lang}.md`), 'utf8');
}
function languageSwitcher(current) {
    return exports.DOC_LANGS.map((l) => (l === current ? `**${LANG_NAMES[l]}**` : `[${LANG_NAMES[l]}](/${(0, exports.docsPath)(l)})`)).join(' · ');
}
function buildPublicOpenApi(app, lang, structure = buildPublicOpenApiStructure(app)) {
    const document = structuredClone(structure);
    const missing = applyTexts(document, exports.DOC_TEXTS[lang]);
    document.info.description = `${languageSwitcher(lang)}\n\n${readGuide(lang)}`;
    return { document, missing };
}
function setupPublicDocs(app, warn) {
    const structure = buildPublicOpenApiStructure(app);
    for (const lang of exports.DOC_LANGS) {
        const { document, missing } = buildPublicOpenApi(app, lang, structure);
        if (missing.length > 0)
            warn(`public docs (${lang}): ${missing.length} text key(s) missing: ${missing.join(', ')}`);
        swagger_1.SwaggerModule.setup((0, exports.docsPath)(lang), app, document, {
            jsonDocumentUrl: `${(0, exports.docsPath)(lang)}/openapi.json`,
            yamlDocumentUrl: `${(0, exports.docsPath)(lang)}/openapi.yaml`,
            customSiteTitle: exports.DOC_TEXTS[lang]['ui.siteTitle'],
            swaggerOptions: {
                initOAuth: { usePkceWithAuthorizationCodeGrant: true, scopes: [...oauth_scopes_1.PUBLIC_SCOPES] },
                oauth2RedirectUrl: exports.SWAGGER_OAUTH2_REDIRECT_URL,
                persistAuthorization: false,
                displayOperationId: true,
                docExpansion: 'list',
                tagsSorter: 'none',
                operationsSorter: 'none',
            },
        });
    }
}
function pickDocsLang(acceptLanguage) {
    const header = Array.isArray(acceptLanguage) ? acceptLanguage.join(',') : (acceptLanguage ?? '');
    const ranked = header
        .split(',')
        .map((part, index) => {
        const [tag, ...params] = part.trim().split(';');
        const q = params.map((p) => /^\s*q=([\d.]+)\s*$/i.exec(p)?.[1]).find((v) => v !== undefined);
        return { lang: tag.trim().toLowerCase().split('-')[0], q: q === undefined ? 1 : Number(q), index };
    })
        .filter((e) => e.lang && Number.isFinite(e.q) && e.q > 0)
        .sort((a, b) => b.q - a.q || a.index - b.index);
    for (const entry of ranked) {
        if (exports.DOC_LANGS.includes(entry.lang))
            return entry.lang;
    }
    return 'en';
}
//# sourceMappingURL=openapi.js.map