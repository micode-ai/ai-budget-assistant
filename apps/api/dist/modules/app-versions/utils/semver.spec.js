"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const semver_1 = require("./semver");
describe('compareSemver', () => {
    it('returns 0 for equal versions', () => {
        expect((0, semver_1.compareSemver)('1.0.0', '1.0.0')).toBe(0);
    });
    it('returns negative when a < b', () => {
        expect((0, semver_1.compareSemver)('1.0.0', '1.0.1')).toBeLessThan(0);
        expect((0, semver_1.compareSemver)('1.0.0', '1.1.0')).toBeLessThan(0);
        expect((0, semver_1.compareSemver)('1.9.0', '1.10.0')).toBeLessThan(0);
        expect((0, semver_1.compareSemver)('0.9.9', '1.0.0')).toBeLessThan(0);
    });
    it('returns positive when a > b', () => {
        expect((0, semver_1.compareSemver)('1.0.1', '1.0.0')).toBeGreaterThan(0);
        expect((0, semver_1.compareSemver)('2.0.0', '1.99.99')).toBeGreaterThan(0);
    });
    it('throws on malformed input', () => {
        expect(() => (0, semver_1.compareSemver)('1.0', '1.0.0')).toThrow();
        expect(() => (0, semver_1.compareSemver)('foo', '1.0.0')).toThrow();
        expect(() => (0, semver_1.compareSemver)('1.0.0-beta', '1.0.0')).toThrow();
    });
});
describe('isSemver', () => {
    it('returns true for valid x.y.z strings', () => {
        expect((0, semver_1.isSemver)('1.0.0')).toBe(true);
        expect((0, semver_1.isSemver)('10.20.30')).toBe(true);
    });
    it('returns false otherwise', () => {
        expect((0, semver_1.isSemver)('1.0')).toBe(false);
        expect((0, semver_1.isSemver)('1.0.0-beta')).toBe(false);
        expect((0, semver_1.isSemver)('v1.0.0')).toBe(false);
        expect((0, semver_1.isSemver)('')).toBe(false);
    });
});
//# sourceMappingURL=semver.spec.js.map