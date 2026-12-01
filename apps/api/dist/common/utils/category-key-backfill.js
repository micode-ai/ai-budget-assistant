"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildBackfillValues = buildBackfillValues;
const category_catalog_1 = require("./category-catalog");
function buildBackfillValues() {
    const rows = [];
    for (const [id, key] of (0, category_catalog_1.catalogNameIndex)()) {
        const sep = id.indexOf(':');
        const type = id.slice(0, sep);
        const name = id.slice(sep + 1).replace(/'/g, "''");
        rows.push(`      ('${type}', '${name}', '${key}')`);
    }
    rows.sort();
    return rows.join(',\n');
}
//# sourceMappingURL=category-key-backfill.js.map