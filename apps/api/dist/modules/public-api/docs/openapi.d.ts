import type { INestApplication } from '@nestjs/common';
import { type OpenAPIObject } from '@nestjs/swagger';
export declare const DOC_LANGS: readonly ["en", "pl", "ru"];
export type DocLang = (typeof DOC_LANGS)[number];
export type DocTexts = Readonly<Record<string, string>>;
export declare const DOC_TEXTS: Record<DocLang, DocTexts>;
export declare const PUBLIC_API_BASE_URL = "https://api.ai-budget.pl";
export declare const AUTHORIZE_URL = "https://app.ai-budget.pl/authorize";
export declare const TOKEN_URL = "https://api.ai-budget.pl/oauth/token";
export declare const SWAGGER_OAUTH2_REDIRECT_URL = "https://api.ai-budget.pl/public/docs/oauth2-redirect.html";
export declare const DOC_TAGS: readonly ["OAuth", "Account", "Categories", "Expenses"];
export declare const NON_DOCUMENT_TEXT_KEYS: readonly ["ui.siteTitle"];
export declare const docsPath: (lang: DocLang) => string;
export declare function buildPublicOpenApiStructure(app: INestApplication): OpenAPIObject;
export declare const SHARED_PARAM_KEYS: string[];
export interface TextSlot {
    key: string;
    set: (value: string) => void;
}
export declare function textSlots(doc: OpenAPIObject): TextSlot[];
export declare function applyTexts(doc: OpenAPIObject, texts: DocTexts): string[];
export declare function readGuide(lang: DocLang): string;
export declare function buildPublicOpenApi(app: INestApplication, lang: DocLang, structure?: OpenAPIObject): {
    document: OpenAPIObject;
    missing: string[];
};
export declare function setupPublicDocs(app: INestApplication, warn: (message: string) => void): void;
export declare function pickDocsLang(acceptLanguage: string | string[] | undefined): DocLang;
