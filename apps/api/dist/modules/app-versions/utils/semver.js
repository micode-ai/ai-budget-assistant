"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSemver = isSemver;
exports.compareSemver = compareSemver;
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;
function isSemver(version) {
    return SEMVER_RE.test(version);
}
function compareSemver(a, b) {
    const ma = SEMVER_RE.exec(a);
    const mb = SEMVER_RE.exec(b);
    if (!ma || !mb) {
        throw new Error(`Invalid semver: ${!ma ? a : b}`);
    }
    for (let i = 1; i <= 3; i++) {
        const diff = Number(ma[i]) - Number(mb[i]);
        if (diff !== 0)
            return diff;
    }
    return 0;
}
//# sourceMappingURL=semver.js.map