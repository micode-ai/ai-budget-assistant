"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const header_fingerprint_1 = require("./header-fingerprint");
describe('headerFingerprint', () => {
    it('returns a 64-char hex string', () => {
        expect((0, header_fingerprint_1.headerFingerprint)(['Data', 'Kwota'])).toMatch(/^[a-f0-9]{64}$/);
    });
    it('is stable across order, case, and whitespace', () => {
        const a = (0, header_fingerprint_1.headerFingerprint)(['Data operacji', 'Kwota', 'Opis']);
        const b = (0, header_fingerprint_1.headerFingerprint)(['  KWOTA ', 'opis', 'data operacji']);
        expect(a).toBe(b);
    });
    it('differs for different header sets', () => {
        expect((0, header_fingerprint_1.headerFingerprint)(['A', 'B'])).not.toBe((0, header_fingerprint_1.headerFingerprint)(['A', 'B', 'C']));
    });
    it('ignores empty headers', () => {
        expect((0, header_fingerprint_1.headerFingerprint)(['Data', '', 'Kwota'])).toBe((0, header_fingerprint_1.headerFingerprint)(['Data', 'Kwota']));
    });
});
//# sourceMappingURL=header-fingerprint.spec.js.map