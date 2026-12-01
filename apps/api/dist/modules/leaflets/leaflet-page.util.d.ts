export interface RawLeafletItem {
    name: string;
    canonicalName: string;
    promoPrice: number;
    regularPrice: number | null;
    currencyCode: string;
    condition: string | null;
    validFrom: string | null;
    validTo: string | null;
    basketIndex: number | null;
}
export interface NormalizedLeafletPage {
    readable: boolean;
    chain: string | null;
    validFrom: string | null;
    validTo: string | null;
    items: RawLeafletItem[];
}
export declare const LEAFLET_PAGE_FORMAT: {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                chain: {
                    readonly type: readonly ["string", "null"];
                };
                validFrom: {
                    readonly type: readonly ["string", "null"];
                };
                validTo: {
                    readonly type: readonly ["string", "null"];
                };
                items: {
                    type: string;
                    items: {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            name: {
                                type: string;
                            };
                            canonicalName: {
                                type: string;
                            };
                            promoPrice: {
                                readonly type: readonly ["number", "null"];
                            };
                            regularPrice: {
                                readonly type: readonly ["number", "null"];
                            };
                            currencyCode: {
                                readonly type: readonly ["string", "null"];
                            };
                            condition: {
                                readonly type: readonly ["string", "null"];
                            };
                            validFrom: {
                                readonly type: readonly ["string", "null"];
                            };
                            validTo: {
                                readonly type: readonly ["string", "null"];
                            };
                            basketIndex: {
                                type: string[];
                            };
                        };
                    };
                };
            };
        };
    };
};
export declare function normalizeLeafletPage(raw: unknown, basketSize: number, now: Date): NormalizedLeafletPage;
