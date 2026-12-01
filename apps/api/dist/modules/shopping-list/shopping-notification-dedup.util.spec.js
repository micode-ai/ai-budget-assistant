"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const shopping_notification_dedup_util_1 = require("./shopping-notification-dedup.util");
describe('shopping-notification-dedup.util', () => {
    it('builds a restock key bound to the last-purchase date', () => {
        expect((0, shopping_notification_dedup_util_1.restockDedupKey)('Bread', '2026-07-13')).toBe('restock:Bread:2026-07-13');
    });
    it('builds a deal key bound to product, merchant and week', () => {
        expect((0, shopping_notification_dedup_util_1.dealDedupKey)('Milk', 'Lidl', '2026-07-13')).toBe('deal:Milk:Lidl:2026-07-13');
    });
    it('weekBucket returns the Monday (UTC) of the given date', () => {
        expect((0, shopping_notification_dedup_util_1.weekBucket)(new Date('2026-07-13T00:00:00Z'))).toBe('2026-07-13');
        expect((0, shopping_notification_dedup_util_1.weekBucket)(new Date('2026-07-17T09:30:00Z'))).toBe('2026-07-13');
        expect((0, shopping_notification_dedup_util_1.weekBucket)(new Date('2026-07-19T23:00:00Z'))).toBe('2026-07-13');
        expect((0, shopping_notification_dedup_util_1.weekBucket)(new Date('2026-07-20T00:00:00Z'))).toBe('2026-07-20');
    });
});
//# sourceMappingURL=shopping-notification-dedup.util.spec.js.map