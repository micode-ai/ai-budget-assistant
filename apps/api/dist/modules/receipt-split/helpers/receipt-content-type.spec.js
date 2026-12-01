"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_content_type_1 = require("./receipt-content-type");
const bytes = (...values) => Buffer.from(values);
const ascii = (text, pad = 0) => Buffer.concat([Buffer.from(text, 'ascii'), Buffer.alloc(pad)]);
describe('sniffReceiptContentType', () => {
    it('recognizes a JPEG', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10))).toBe('image/jpeg');
    });
    it('recognizes a PNG', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00))).toBe('image/png');
    });
    it('recognizes a WebP', () => {
        const webp = Buffer.concat([ascii('RIFF'), bytes(0, 0, 0, 0), ascii('WEBP')]);
        expect((0, receipt_content_type_1.sniffReceiptContentType)(webp)).toBe('image/webp');
    });
    it('recognizes a PDF', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(ascii('%PDF-1.4\n%âãÏÓ'))).toBe('application/pdf');
    });
    it('recognizes a HEIC', () => {
        const heic = Buffer.concat([bytes(0, 0, 0, 0x18), ascii('ftypheic'), bytes(0, 0, 0, 0)]);
        expect((0, receipt_content_type_1.sniffReceiptContentType)(heic)).toBe('image/heic');
    });
    it('refuses bytes it cannot identify rather than guessing', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(ascii('<html><script>alert(1)</script>'))).toBeNull();
        expect((0, receipt_content_type_1.sniffReceiptContentType)(Buffer.alloc(0))).toBeNull();
        expect((0, receipt_content_type_1.sniffReceiptContentType)(bytes(0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08))).toBeNull();
    });
    it('ignores a caller-supplied content type completely', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(ascii('<html>hi'), 'image/jpeg')).toBeNull();
        expect((0, receipt_content_type_1.sniffReceiptContentType)(bytes(0xff, 0xd8, 0xff), 'text/html')).toBe('image/jpeg');
    });
    it('is not fooled by a signature appearing later in the file', () => {
        expect((0, receipt_content_type_1.sniffReceiptContentType)(Buffer.concat([ascii('junk'), bytes(0xff, 0xd8, 0xff)]))).toBeNull();
    });
});
//# sourceMappingURL=receipt-content-type.spec.js.map