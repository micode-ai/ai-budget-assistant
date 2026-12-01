export declare const CLIENT_ERROR_LIMITS: {
    readonly platform: 16;
    readonly appVersion: 32;
    readonly message: 1000;
    readonly stack: 8000;
    readonly componentStack: 8000;
    readonly route: 200;
    readonly locale: 10;
};
export declare function redactClientText(text: string): string;
export declare function truncate(text: string, max: number): string;
export declare function firstStackFrame(stack: string): string;
export declare function clientErrorFingerprint(message: string, stack: string): string;
export declare function escapeTelegramHtml(text: string): string;
