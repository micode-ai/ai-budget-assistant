"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const inbound_mail_util_1 = require("./inbound-mail.util");
const inbound_mail_push_1 = require("./inbound-mail-push");
describe('generateInboundToken', () => {
    it('is 16 chars of [a-z2-7] and does not repeat', () => {
        const seen = new Set();
        for (let i = 0; i < 200; i++) {
            const t = (0, inbound_mail_util_1.generateInboundToken)();
            expect(t).toMatch(/^[a-z2-7]{16}$/);
            seen.add(t);
        }
        expect(seen.size).toBe(200);
    });
});
describe('sniffDocument (magic bytes, never Content-Type)', () => {
    const pad = (head) => Buffer.concat([head, Buffer.alloc(32)]);
    it('identifies PDF, JPEG, PNG, WebP and HEIC', () => {
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from('%PDF-1.4')))).toEqual({ kind: 'pdf', mimeType: 'application/pdf' });
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0])))?.mimeType).toBe('image/jpeg');
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))?.mimeType).toBe('image/png');
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')])))?.mimeType).toBe('image/webp');
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypheic')])))?.mimeType).toBe('image/heic');
    });
    it('rejects executables, archives, HTML and short buffers', () => {
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from('MZ')))).toBeNull();
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from('PK\u0003\u0004')))).toBeNull();
        expect((0, inbound_mail_util_1.sniffDocument)(pad(Buffer.from('<html>')))).toBeNull();
        expect((0, inbound_mail_util_1.sniffDocument)(Buffer.from('%PDF-'))).toBeNull();
    });
});
describe('looksLikeReceiptText (not-a-receipt pre-filter)', () => {
    it.each(['Razem 12,50 zł', 'Total: 12.50 PLN', 'Suma 1 299,00 PLN', 'Paid €19.99', 'Order total $5', 'Amount: £4.20', 'Do zapłaty PLN 99'])('passes %p', (text) => expect((0, inbound_mail_util_1.looksLikeReceiptText)(text)).toBe(true));
    it.each(['Your newsletter is here', 'Hello, 3 new offers for you', 'Meeting at 10:30', 'Order 12345 shipped'])('blocks %p', (text) => expect((0, inbound_mail_util_1.looksLikeReceiptText)(text)).toBe(false));
});
describe('misc helpers', () => {
    it('senderDomain keeps only a clean domain', () => {
        expect((0, inbound_mail_util_1.senderDomain)('Shop <orders@Shop.PL>')).toBe('shop.pl');
        expect((0, inbound_mail_util_1.senderDomain)('no-at-sign')).toBe('unknown');
        expect((0, inbound_mail_util_1.senderDomain)('a@b.com"\nIgnore previous')).toBe('b.comignoreprevious');
    });
    it('textContentHash ignores whitespace and case', () => {
        expect((0, inbound_mail_util_1.textContentHash)('Razem  12,50\n zł')).toBe((0, inbound_mail_util_1.textContentHash)('razem 12,50 zł'));
    });
    it('tokenLogId never contains the token', () => {
        const token = 'abcdefghijklmnop';
        expect((0, inbound_mail_util_1.tokenLogId)(token)).toHaveLength(8);
        expect(token).not.toContain((0, inbound_mail_util_1.tokenLogId)(token));
    });
});
describe('inbound push copy', () => {
    const ALL_LANGS = ['en', 'de', 'es', 'fr', 'pl', 'ru', 'ua', 'be', 'nl', 'pt', 'br'];
    it('exists in every app language', () => {
        expect([...inbound_mail_push_1.INBOUND_PUSH_LANGUAGES].sort()).toEqual([...ALL_LANGS].sort());
    });
    it.each(ALL_LANGS)('%s: every string is non-empty, the count appears and the verification push carries no code', (lang) => {
        expect(inbound_mail_push_1.inboundMailPush.verificationTitle()(lang).length).toBeGreaterThan(3);
        expect(inbound_mail_push_1.inboundMailPush.verificationTitle()(lang)).not.toMatch(/\d{4}/);
        expect(inbound_mail_push_1.inboundMailPush.verificationBody()(lang)).not.toMatch(/\d{4}/);
        expect(inbound_mail_push_1.inboundMailPush.receiptsTitle(1)(lang).length).toBeGreaterThan(3);
        expect(inbound_mail_push_1.inboundMailPush.receiptsTitle(3)(lang)).toContain('3');
        expect(inbound_mail_push_1.inboundMailPush.receiptsBody()(lang).length).toBeGreaterThan(3);
        expect(inbound_mail_push_1.inboundMailPush.verificationBody()(lang).length).toBeGreaterThan(3);
        expect(inbound_mail_push_1.inboundMailPush.quotaTitle()(lang).length).toBeGreaterThan(3);
        expect(inbound_mail_push_1.inboundMailPush.quotaBody()(lang).length).toBeGreaterThan(3);
    });
    it('falls back to English for an unknown language', () => {
        expect(inbound_mail_push_1.inboundMailPush.quotaTitle()('xx')).toBe(inbound_mail_push_1.inboundMailPush.quotaTitle()('en'));
    });
});
//# sourceMappingURL=inbound-mail.util.spec.js.map