export declare const STORY_BLOCK_TYPES: readonly ["hero_metric", "narrative_text", "chart", "comparison", "callout", "achievement"];
export declare const STORY_TONES: readonly ["positive", "neutral", "warning", "celebration"];
export declare const STORY_CHART_TYPES: readonly ["bar", "donut", "line"];
export declare const STORY_RESPONSE_SCHEMA: {
    readonly type: "object";
    readonly properties: {
        readonly blocks: {
            readonly type: "array";
            readonly items: {
                readonly type: "object";
                readonly properties: {
                    readonly type: {
                        readonly type: "string";
                        readonly enum: readonly ["hero_metric", "narrative_text", "chart", "comparison", "callout", "achievement"];
                    };
                    readonly order: {
                        readonly type: "integer";
                    };
                    readonly content: {
                        readonly type: "object";
                        readonly properties: {
                            readonly title: {
                                type: string[];
                            };
                            readonly text: {
                                type: string[];
                            };
                            readonly icon: {
                                type: string[];
                            };
                            readonly tone: {
                                readonly type: readonly ["string", "null"];
                                readonly enum: readonly ["positive", "neutral", "warning", "celebration", null];
                            };
                            readonly metrics: {
                                readonly type: readonly ["array", "null"];
                                readonly items: {
                                    readonly type: "object";
                                    readonly properties: {
                                        readonly label: {
                                            readonly type: "string";
                                        };
                                        readonly value: {
                                            readonly type: "string";
                                        };
                                        readonly change: {
                                            type: string[];
                                        };
                                    };
                                    readonly required: readonly ["label", "value", "change"];
                                    readonly additionalProperties: false;
                                };
                            };
                            readonly chartConfig: {
                                readonly type: readonly ["object", "null"];
                                readonly properties: {
                                    readonly chartType: {
                                        readonly type: "string";
                                        readonly enum: readonly ["bar", "donut", "line"];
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
                                                    type: string[];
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
                        };
                        readonly required: readonly ["title", "text", "icon", "tone", "metrics", "chartConfig"];
                        readonly additionalProperties: false;
                    };
                };
                readonly required: readonly ["type", "order", "content"];
                readonly additionalProperties: false;
            };
        };
        readonly summary: {
            readonly type: "string";
        };
    };
    readonly required: readonly ["blocks", "summary"];
    readonly additionalProperties: false;
};
export declare function stripNulls<T>(value: T): T;
