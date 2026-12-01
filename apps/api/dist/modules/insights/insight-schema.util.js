"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INSIGHT_SEVERITIES = void 0;
exports.buildInsightsResponseSchema = buildInsightsResponseSchema;
exports.INSIGHT_SEVERITIES = ['info', 'warning', 'critical'];
function buildInsightsResponseSchema(insightTypes, chartTypes) {
    return {
        type: 'object',
        properties: {
            insights: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        insightType: { type: 'string', enum: [...insightTypes] },
                        title: { type: 'string' },
                        description: { type: 'string' },
                        severity: { type: 'string', enum: [...exports.INSIGHT_SEVERITIES] },
                        chartConfig: {
                            type: 'object',
                            properties: {
                                chartType: { type: 'string', enum: [...chartTypes] },
                                title: { type: 'string' },
                                data: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            label: { type: 'string' },
                                            value: { type: 'number' },
                                            color: { type: ['string', 'null'] },
                                        },
                                        required: ['label', 'value', 'color'],
                                        additionalProperties: false,
                                    },
                                },
                            },
                            required: ['chartType', 'title', 'data'],
                            additionalProperties: false,
                        },
                        actionSuggestion: { type: 'string' },
                    },
                    required: ['insightType', 'title', 'description', 'severity', 'chartConfig', 'actionSuggestion'],
                    additionalProperties: false,
                },
            },
        },
        required: ['insights'],
        additionalProperties: false,
    };
}
//# sourceMappingURL=insight-schema.util.js.map