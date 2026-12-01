"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const dir = (0, path_1.join)(__dirname, '../../../prisma/migrations');
const OWNER = '20261027000000_category_system_keys';
const DROP_INDEX = /DROP\s+INDEX\s+(IF\s+EXISTS\s+)?[^;]*categories_account_system_key_type_live_key/i;
describe('partial unique index guard', () => {
    it('the pattern matches the statements Prisma would generate', () => {
        expect(DROP_INDEX.test('DROP INDEX "categories_account_system_key_type_live_key";')).toBe(true);
        expect(DROP_INDEX.test('DROP INDEX IF EXISTS "categories_account_system_key_type_live_key";')).toBe(true);
        expect(DROP_INDEX.test('DROP INDEX "categories_other_key";')).toBe(false);
    });
    it('no other migration drops the categories system_key live index', () => {
        const offenders = (0, fs_1.readdirSync)(dir, { withFileTypes: true })
            .filter((d) => d.isDirectory() && d.name !== OWNER)
            .filter((d) => DROP_INDEX.test((0, fs_1.readFileSync)((0, path_1.join)(dir, d.name, 'migration.sql'), 'utf8')))
            .map((d) => d.name);
        expect(offenders).toEqual([]);
    });
});
//# sourceMappingURL=category-system-key-index-guard.spec.js.map