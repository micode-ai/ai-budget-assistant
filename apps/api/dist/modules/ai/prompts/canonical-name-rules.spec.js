"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const canonical_name_rules_1 = require("./canonical-name-rules");
describe('CANONICAL_NAME_RULES', () => {
    it('keeps the canonicalName rules text and OCR uses the constant', () => {
        expect(canonical_name_rules_1.CANONICAL_NAME_RULES).toContain('"MLEKO 3,2% ŁACIATE 1L 6SZT"       → "Mleko Łaciate 3,2% 1L"');
        const src = (0, fs_1.readFileSync)((0, path_1.join)(__dirname, '../services/ocr.service.ts'), 'utf8');
        expect(src).toContain('CANONICAL_NAME_RULES');
        expect(src).not.toContain('canonicalName rules — brand/product name');
    });
});
//# sourceMappingURL=canonical-name-rules.spec.js.map