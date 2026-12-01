"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const format_whatsapp_1 = require("./format-whatsapp");
describe('markdownToWhatsApp', () => {
    it('converts **bold** to *bold*', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('Hello **world**')).toBe('Hello *world*');
    });
    it('converts *italic* to _italic_', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('Some *italic* text')).toBe('Some _italic_ text');
    });
    it('keeps `code` as-is', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('use `foo()` here')).toBe('use `foo()` here');
    });
    it('keeps ```block``` as-is', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('```js\nfoo()\n```')).toBe('```js\nfoo()\n```');
    });
    it('handles mixed formatting (bold + italic + code)', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('**Title**: *emphasis* and `code`'))
            .toBe('*Title*: _emphasis_ and `code`');
    });
    it('passes plain text through', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('plain text here')).toBe('plain text here');
    });
    it('handles bold and italic on same line without collision', () => {
        expect((0, format_whatsapp_1.markdownToWhatsApp)('**big** and *small*')).toBe('*big* and _small_');
    });
});
//# sourceMappingURL=format-whatsapp.spec.js.map