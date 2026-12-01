"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiStatementParser = void 0;
exports.toParserResult = toParserResult;
function toParserResult(rows) {
    return {
        rows: rows.map((r, idx) => ({
            idx,
            kind: r.amount < 0 ? 'expense' : 'income',
            date: r.date,
            amount: Math.abs(r.amount),
            currencyCode: r.currencyCode,
            description: r.description || r.merchant || '',
            merchant: r.merchant,
            suggestedCategoryName: undefined,
        })),
        detectedHeaders: [],
    };
}
class AiStatementParser {
    constructor() {
        this.id = 'ai';
        this.displayName = 'AI (any bank)';
        this.format = 'pdf';
    }
    detect(_headers, _sampleRows) {
        return false;
    }
    parse(_text, _opts) {
        throw new Error('AiStatementParser rows are supplied by StatementAiService');
    }
}
exports.AiStatementParser = AiStatementParser;
//# sourceMappingURL=ai-statement.parser.js.map