import type { Response } from 'express';
export declare function createRedirectHtmlResolver(resolve?: () => string): () => string | null;
export declare class PublicDocsController {
    private readonly redirectHtml;
    constructor(redirectHtml?: () => string | null);
    redirect(acceptLanguage: string | undefined, res: Response): void;
    oauth2Redirect(res: Response): void;
}
