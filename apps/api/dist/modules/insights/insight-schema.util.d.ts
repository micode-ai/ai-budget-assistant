export declare const INSIGHT_SEVERITIES: readonly ["info", "warning", "critical"];
export declare function buildInsightsResponseSchema(insightTypes: readonly string[], chartTypes: readonly string[]): {
    readonly type: "object";
    readonly properties: {
        readonly insights: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly insightType: {
                        readonly type: "string";
                        readonly enum: readonly string[];
                    };
                    readonly title: {
                        readonly type: "string";
                    };
                    readonly description: {
                        readonly type: "string";
                    };
                    readonly severity: {
                        readonly type: "string";
                        readonly enum: readonly ["info", "warning", "critical"];
                    };
                    readonly chartConfig: {
                        readonly type: "object";
                        readonly properties: {
                            readonly chartType: {
                                readonly type: "string";
                                readonly enum: readonly string[];
                            };
                            readonly title: {
                                readonly type: "string";
                            };
                            readonly data: {
                                readonly type: "array";
                                readonly items: {
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly label: {
                                            readonly type: "string";
                                        };
                                        readonly value: {
                                            readonly type: "number";
                                        };
                                        readonly color: {
                                            readonly type: readonly ["string", "null"];
                                        };
                                    };
                                    readonly required: readonly ["label", "value", "color"];
                                    readonly additionalProperties: false;
                                };
                            };
                        };
                        readonly required: readonly ["chartType", "title", "data"];
                        readonly additionalProperties: false;
                    };
                    readonly actionSuggestion: {
                        readonly type: "string";
                    };
                };
                readonly required: readonly ["insightType", "title", "description", "severity", "chartConfig", "actionSuggestion"];
                readonly additionalProperties: false;
            };
        };
    };
    readonly required: readonly ["insights"];
    readonly additionalProperties: false;
};
