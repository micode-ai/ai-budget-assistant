"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sniffReceiptContentType = sniffReceiptContentType;
const MAGIC = [
    { bytes: [0xff, 0xd8, 0xff], type: 'image/jpeg' },
    { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], type: 'image/png' },
    { bytes: [0x25, 0x50, 0x44, 0x46], type: 'application/pdf' },
    { bytes: [0x47, 0x49, 0x46, 0x38], type: 'image/gif' },
];
const ISO_BMFF_BRANDS = [
    { brand: 'heic', type: 'image/heic' },
    { brand: 'heix', type: 'image/heic' },
    { brand: 'heif', type: 'image/heif' },
    { brand: 'mif1', type: 'image/heif' },
];
function startsWith(buffer, prefix) {
    if (buffer.length < prefix.length)
        return false;
    return prefix.every((byte, index) => buffer[index] === byte);
}
function sniffReceiptContentType(buffer, _storedMimeType) {
    for (const { bytes, type } of MAGIC) {
        if (startsWith(buffer, bytes))
            return type;
    }
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
        return 'image/webp';
    }
    if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
        const brand = buffer.toString('ascii', 8, 12);
        const match = ISO_BMFF_BRANDS.find((entry) => entry.brand === brand);
        if (match)
            return match.type;
    }
    return null;
}
//# sourceMappingURL=receipt-content-type.js.map