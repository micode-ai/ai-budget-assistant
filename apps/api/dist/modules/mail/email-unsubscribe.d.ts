export declare function signUnsubscribeToken(userId: string, secret: string): string;
export declare function verifyUnsubscribeToken(userId: string, token: string, secret: string): boolean;
export declare function signSupportUnsubscribeToken(userId: string, secret: string): string;
export declare function verifySupportUnsubscribeToken(userId: string, token: string, secret: string): boolean;
export declare function buildUnsubscribeUrl(baseUrl: string, userId: string, secret: string): string;
export declare function buildSupportUnsubscribeUrl(baseUrl: string, userId: string, secret: string): string;
