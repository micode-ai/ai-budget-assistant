"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const public_encryption_fields_1 = require("./public-encryption-fields");
const { ENCRYPTION_FIELDS } = require('../../../../../packages/shared-utils/src/constants');
const ENTITIES = ['expense', 'expense_item', 'income', 'budget', 'tag', 'project', 'category'];
describe('PUBLIC_TIER1_FIELDS vs shared-utils ENCRYPTION_FIELDS', () => {
    it.each(ENTITIES)('%s: every shared tier-1 field is either nulled by the API or not exposed at all', (entity) => {
        const shared = ENCRYPTION_FIELDS[entity];
        expect(shared).toBeDefined();
        const local = public_encryption_fields_1.PUBLIC_TIER1_FIELDS[entity];
        const covered = new Set([...Object.keys(local.nulled), ...local.notExposed]);
        expect(shared.tier1.filter((f) => !covered.has(f))).toEqual([]);
    });
    it.each(ENTITIES)('%s: the API copy names no field the app does not encrypt at tier 1 (stale copy)', (entity) => {
        const shared = new Set(ENCRYPTION_FIELDS[entity].tier1);
        const local = public_encryption_fields_1.PUBLIC_TIER1_FIELDS[entity];
        expect([...Object.keys(local.nulled), ...local.notExposed].filter((f) => !shared.has(f))).toEqual([]);
    });
    it('derives the public encrypted_fields lists', () => {
        expect(public_encryption_fields_1.EXPENSE_TIER1_ENCRYPTED_FIELDS).toEqual([
            'description',
            'notes',
            'merchant',
            'location.name',
            'items.description',
            'tags.name',
            'project.name',
        ]);
        expect(public_encryption_fields_1.CATEGORY_TIER1_ENCRYPTED_FIELDS).toEqual(['name']);
        expect(public_encryption_fields_1.INCOME_TIER1_ENCRYPTED_FIELDS).toEqual(['description', 'notes', 'category.name', 'tags.name', 'project.name']);
        expect(public_encryption_fields_1.BUDGET_TIER1_ENCRYPTED_FIELDS).toEqual(['name', 'allocations.category_name']);
        expect(public_encryption_fields_1.ANALYTICS_BY_CATEGORY_TIER1_ENCRYPTED_FIELDS).toEqual(['category_name']);
    });
});
//# sourceMappingURL=public-encryption-fields.spec.js.map