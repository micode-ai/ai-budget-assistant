"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STORY_RESPONSE_SCHEMA = exports.STORY_CHART_TYPES = exports.STORY_TONES = exports.STORY_BLOCK_TYPES = void 0;
exports.stripNulls = stripNulls;
const nullable = (type, extra = {}) => ({ type: [type, 'null'], ...extra });
exports.STORY_BLOCK_TYPES = ['hero_metric', 'narrative_text', 'chart', 'comparison', 'callout', 'achievement'];
exports.STORY_TONES = ['positive', 'neutral', 'warning', 'celebration'];
exports.STORY_CHART_TYPES = ['bar', 'donut', 'line'];
exports.STORY_RESPONSE_SCHEMA = {
    type: 'object',
    properties: {
        blocks: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    type: { type: 'string', enum: [...exports.STORY_BLOCK_TYPES] },
                    order: { type: 'integer' },
                    content: {
                        type: 'object',
                        properties: {
                            title: nullable('string'),
                            text: nullable('string'),
                            icon: nullable('string'),
                            tone: { type: ['string', 'null'], enum: [...exports.STORY_TONES, null] },
                            metrics: {
                                type: ['array', 'null'],
                                items: {
                                    type: 'object',
                                    properties: {
                                        label: { type: 'string' },
                                        value: { type: 'string' },
                                        change: nullable('number'),
                                    },
                                    required: ['label', 'value', 'change'],
                                    additionalProperties: false,
                                },
                            },
                            chartConfig: {
                                type: ['object', 'null'],
                                properties: {
                                    chartType: { type: 'string', enum: [...exports.STORY_CHART_TYPES] },
                                    title: { type: 'string' },
                                    data: {
                                        type: 'array',
                                        items: {
                                            type: 'object',
                                            properties: {
                                                label: { type: 'string' },
                                                value: { type: 'number' },
                                                color: nullable('string'),
                                            },
                                            required: ['label', 'value', 'color'],
                                            additionalProperties: false,
                                        },
                                    },
                                },
                                required: ['chartType', 'title', 'data'],
                                additionalProperties: false,
                            },
                        },
                        required: ['title', 'text', 'icon', 'tone', 'metrics', 'chartConfig'],
                        additionalProperties: false,
                    },
                },
                required: ['type', 'order', 'content'],
                additionalProperties: false,
            },
        },
        summary: { type: 'string' },
    },
    required: ['blocks', 'summary'],
    additionalProperties: false,
};
function stripNulls(value) {
    if (Array.isArray(value))
        return value.map((v) => stripNulls(v));
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            if (v === null)
                continue;
            out[k] = stripNulls(v);
        }
        return out;
    }
    return value;
}
//# sourceMappingURL=story-blocks.util.js.map