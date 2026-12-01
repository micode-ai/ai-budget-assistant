"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPdfBuffer = isPdfBuffer;
exports.extractPdfText = extractPdfText;
const pdf_parse_1 = require("pdf-parse");
function isPdfBuffer(buf) {
    return buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-';
}
async function extractPdfText(buf, pageJoiner) {
    const parser = new pdf_parse_1.PDFParse({ data: buf });
    try {
        const result = await parser.getText(pageJoiner ? { pageJoiner } : {});
        return result.text;
    }
    finally {
        await parser.destroy();
    }
}
//# sourceMappingURL=pdf-text.js.map