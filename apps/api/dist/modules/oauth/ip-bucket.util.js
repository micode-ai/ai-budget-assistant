"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ipBucket = ipBucket;
const net_1 = require("net");
function ipBucket(raw) {
    const ip = raw.trim().toLowerCase().replace(/%.*$/, '');
    if ((0, net_1.isIPv4)(ip))
        return ip;
    if (!(0, net_1.isIPv6)(ip))
        return ip;
    const groups = expandIPv6(ip);
    if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
        return `${groups[6] >> 8}.${groups[6] & 0xff}.${groups[7] >> 8}.${groups[7] & 0xff}`;
    }
    return `${groups
        .slice(0, 4)
        .map((g) => g.toString(16))
        .join(':')}::/64`;
}
function expandIPv6(ip) {
    let s = ip;
    const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (tail) {
        const [a, b, c, d] = tail[1].split('.').map(Number);
        s = `${s.slice(0, -tail[1].length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
    }
    const [head, rest] = s.split('::');
    const h = head ? head.split(':') : [];
    const r = rest !== undefined && rest !== '' ? rest.split(':') : [];
    const missing = s.includes('::') ? 8 - h.length - r.length : 0;
    return [...h, ...Array(missing).fill('0'), ...r].map((g) => parseInt(g, 16));
}
//# sourceMappingURL=ip-bucket.util.js.map