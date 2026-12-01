"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ip_bucket_util_1 = require("./ip-bucket.util");
describe('ipBucket', () => {
    it('keeps an IPv4 address as is', () => {
        expect((0, ip_bucket_util_1.ipBucket)('203.0.113.7')).toBe('203.0.113.7');
        expect((0, ip_bucket_util_1.ipBucket)(' 203.0.113.7 ')).toBe('203.0.113.7');
    });
    it('groups every IPv6 address of one /64 into one bucket', () => {
        const a = (0, ip_bucket_util_1.ipBucket)('2001:db8:1234:5678::1');
        const b = (0, ip_bucket_util_1.ipBucket)('2001:0db8:1234:5678:ffff:eeee:dddd:cccc');
        const c = (0, ip_bucket_util_1.ipBucket)('2001:DB8:1234:5678:0:0:0:abcd');
        expect(a).toBe('2001:db8:1234:5678::/64');
        expect(b).toBe(a);
        expect(c).toBe(a);
    });
    it('separates different /64s', () => {
        expect((0, ip_bucket_util_1.ipBucket)('2001:db8:1234:5679::1')).not.toBe((0, ip_bucket_util_1.ipBucket)('2001:db8:1234:5678::1'));
    });
    it('handles :: at the start, a zone id and loopback', () => {
        expect((0, ip_bucket_util_1.ipBucket)('::1')).toBe('0:0:0:0::/64');
        expect((0, ip_bucket_util_1.ipBucket)('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
    });
    it('treats an IPv4-mapped IPv6 address as its IPv4 address', () => {
        expect((0, ip_bucket_util_1.ipBucket)('::ffff:203.0.113.7')).toBe('203.0.113.7');
        expect((0, ip_bucket_util_1.ipBucket)('::ffff:cb00:7107')).toBe('203.0.113.7');
    });
    it('keeps an unparseable value as its own bucket', () => {
        expect((0, ip_bucket_util_1.ipBucket)('unknown')).toBe('unknown');
    });
});
//# sourceMappingURL=ip-bucket.util.spec.js.map