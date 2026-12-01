"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const community_price_util_1 = require("./community-price.util");
describe('mondayOfWeek', () => {
    it('returns the same date (midnight) when given a Monday', () => {
        const monday = new Date('2026-07-06T15:30:00');
        const result = (0, community_price_util_1.mondayOfWeek)(monday);
        expect(result.getDay()).toBe(1);
        expect(result.getDate()).toBe(6);
        expect(result.getHours()).toBe(0);
    });
    it('rolls a mid-week date back to the preceding Monday', () => {
        const wednesday = new Date('2026-07-08T09:00:00');
        const result = (0, community_price_util_1.mondayOfWeek)(wednesday);
        expect(result.getDay()).toBe(1);
        expect(result.getDate()).toBe(6);
        expect(result.getMonth()).toBe(6);
    });
    it('rolls a Sunday back to the Monday six days prior (Monday-based week)', () => {
        const sunday = new Date('2026-07-12T23:59:00');
        const result = (0, community_price_util_1.mondayOfWeek)(sunday);
        expect(result.getDay()).toBe(1);
        expect(result.getDate()).toBe(6);
    });
});
describe('regionBucket', () => {
    it('uses the reverse-geocoded city when available, lowercased and trimmed', () => {
        expect((0, community_price_util_1.regionBucket)(52.2297, 21.0122, '  Warszawa ')).toBe('warszawa');
    });
    it('falls back to a rounded grid cell when no city is given', () => {
        expect((0, community_price_util_1.regionBucket)(52.2297, 21.0122, null)).toBe('grid:52.2|21.0');
        expect((0, community_price_util_1.regionBucket)(52.2297, 21.0122, undefined)).toBe('grid:52.2|21.0');
        expect((0, community_price_util_1.regionBucket)(52.2297, 21.0122, '')).toBe('grid:52.2|21.0');
    });
    it('grid cell is deterministic and stable for nearby coordinates (~11km bucket)', () => {
        expect((0, community_price_util_1.regionBucket)(52.234, 21.019, null)).toBe((0, community_price_util_1.regionBucket)(52.229, 21.011, null));
    });
});
describe('computeContributorKey', () => {
    it('is deterministic: same salt + accountId always produces the same key', () => {
        const a = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-abc');
        const b = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-abc');
        expect(a).toBe(b);
    });
    it('produces a 64-char lowercase hex sha256 digest', () => {
        const key = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-abc');
        expect(key).toMatch(/^[0-9a-f]{64}$/);
    });
    it('different accountId -> different key', () => {
        const a = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-abc');
        const b = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-xyz');
        expect(a).not.toBe(b);
    });
    it('different salt -> different key for the same account (anonymity under salt rotation)', () => {
        const a = (0, community_price_util_1.computeContributorKey)('salt-1', 'account-abc');
        const b = (0, community_price_util_1.computeContributorKey)('salt-2', 'account-abc');
        expect(a).not.toBe(b);
    });
    it('never contains the raw accountId as a substring (sanity check on the hash, not the input)', () => {
        const accountId = 'account-abc-123';
        const key = (0, community_price_util_1.computeContributorKey)('salt-1', accountId);
        expect(key).not.toContain(accountId);
    });
});
describe('isEligibleContributor', () => {
    const MIN_AGE = 7;
    const MIN_EXP = 15;
    it('accepts an old account with enough history', () => {
        expect((0, community_price_util_1.isEligibleContributor)(30, 40, MIN_AGE, MIN_EXP)).toBe(true);
    });
    it('rejects a too-young account even with lots of expenses (Sybil register-and-spam)', () => {
        expect((0, community_price_util_1.isEligibleContributor)(2, 100, MIN_AGE, MIN_EXP)).toBe(false);
    });
    it('rejects an old account with too little real usage (aged-but-empty Sybil)', () => {
        expect((0, community_price_util_1.isEligibleContributor)(365, 3, MIN_AGE, MIN_EXP)).toBe(false);
    });
    it('is inclusive at the exact thresholds', () => {
        expect((0, community_price_util_1.isEligibleContributor)(7, 15, MIN_AGE, MIN_EXP)).toBe(true);
    });
    it('honors configurable thresholds (stricter policy rejects a borderline account)', () => {
        expect((0, community_price_util_1.isEligibleContributor)(10, 20, 14, 30)).toBe(false);
    });
});
//# sourceMappingURL=community-price.util.spec.js.map