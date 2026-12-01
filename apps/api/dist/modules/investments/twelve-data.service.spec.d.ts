declare function makeConfigService(apiKey?: string | undefined): any;
declare function jsonResponse(body: unknown, ok?: boolean, status?: number): {
    ok: boolean;
    status: number;
    statusText: string;
    json: () => Promise<unknown>;
};
declare function freshService(apiKey?: string | undefined): any;
