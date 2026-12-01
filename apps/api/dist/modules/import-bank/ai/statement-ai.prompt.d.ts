export declare const MAX_SAMPLE_ROWS = 10;
export declare const MAX_CELL_CHARS = 80;
export declare function buildMappingPrompt(headers: string[], sampleRows: string[][]): string;
export declare function buildExtractionPrompt(pageText: string): string;
export declare function buildMappingFormat(headers: string[]): {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                date: {
                    anyOf: ({
                        type: string;
                        enum: string[];
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                amount: {
                    anyOf: ({
                        type: string;
                        enum: string[];
                    } | {
                        type: string;
                        enum?: undefined;
                    } | {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            debit: {
                                type: string;
                                enum: string[];
                            } | {
                                type: string;
                                enum?: undefined;
                            };
                            credit: {
                                type: string;
                                enum: string[];
                            } | {
                                type: string;
                                enum?: undefined;
                            };
                        };
                    })[];
                };
                description: {
                    anyOf: ({
                        type: string;
                        enum: string[];
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                currency: {
                    anyOf: ({
                        type: string;
                        enum: string[];
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                counterparty: {
                    anyOf: ({
                        type: string;
                        enum: string[];
                    } | {
                        type: string;
                        enum?: undefined;
                    })[];
                };
                amountFormat: {
                    type: string;
                    enum: string[];
                };
                dateFormat: {
                    type: string;
                    enum: string[];
                };
                bankLabel: {
                    readonly type: readonly ["string", "null"];
                };
            };
        };
    };
};
export declare const EXTRACTION_FORMAT: {
    type: "json_schema";
    json_schema: {
        name: string;
        strict: boolean;
        schema: {
            type: string;
            additionalProperties: boolean;
            required: string[];
            properties: {
                rows: {
                    type: string;
                    items: {
                        type: string;
                        additionalProperties: boolean;
                        required: string[];
                        properties: {
                            date: {
                                type: string;
                            };
                            amount: {
                                type: string;
                            };
                            currencyCode: {
                                type: string;
                            };
                            description: {
                                type: string;
                            };
                            merchant: {
                                readonly type: readonly ["string", "null"];
                            };
                        };
                    };
                };
            };
        };
    };
};
