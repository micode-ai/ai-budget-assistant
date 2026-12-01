export declare class PublicApiErrorObject {
    code: string;
    message: string;
    details?: Record<string, unknown>;
}
export declare class PublicApiErrorResponse {
    error: PublicApiErrorObject;
}
export declare const PUBLIC_COMMON_ERROR_STATUSES: readonly [400, 401, 403, 404, 429, 503];
export declare function ApiPublicErrors(...extra: number[]): MethodDecorator & ClassDecorator;
export declare function ApiAccountHeader(): MethodDecorator & ClassDecorator;
